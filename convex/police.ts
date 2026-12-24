import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { requireHome, requireHousehold } from './lib/access'
import { arrivedIn, isHere } from './lib/arrivals'
import { CHECK_IN_LASTS_MS } from './lib/checkIn'
import { FOODS } from './lib/catalog'
import { doingOf } from './lib/doing'
import type { Hooks, Resident } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import {
  CARETAKER_AFTER_MS,
  CAUGHT_CHANCE,
  COVER_CHANCE,
  GRANDMA_CHANCE,
  JAIL_MS,
  MAX_CONES,
  MAX_EXCUSES,
  MAX_MARKS,
  MAX_TUNES,
  NOISE_AFTER_MS,
  TIME_TO_RUN_OFF_LANDING_MS,
  TUNE_SHORTENS_JAIL_MS,
  TURN_UP_MS,
  VISIT_FROM_POINTS,
  VISIT_GRACE_MS,
  VISIT_MS,
  bailFor,
  coolingDown,
  dearer,
  excuseChance,
  fineFor,
  heatOf,
  isQuietTime,
  nextTune,
  offeredExcuses,
  stillHeldAgainst,
  visitValidator,
} from './lib/police'
import { TOLD_ON_NOTE } from './lib/witnesses'
import type { Crime, PoliceHome, PolicePlayer, Visit } from './lib/police'
import { offend, patchPlayer, sendToJail } from './lib/players'
import { usersIn } from './lib/residents'
import { leaveUpsetPetAlone } from './care'
import { ringBell } from './neighbours'
import { complainAboutMusic } from './trouble'
import { playerWithSpot, seenUntilOf } from './lib/whereabouts'
import { homeQuery, homeView } from './lib/homeView'

/** Worth stealing, but never more than an honest minute with flyers would pay. */
const LOOT = FOODS.filter(({ price }) => price <= 12)
const pick = <T>(list: ReadonlyArray<T>) =>
  list[Math.floor(Math.random() * list.length)]

async function patchPolice(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (police: PoliceHome) => Partial<PoliceHome>,
) {
  await patchHousehold(ctx, { _id: householdId }, ({ police = {} }) => ({
    police: { ...police, ...change(police) },
  }))
}

export async function patchCrook(
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  change: (player: PolicePlayer) => Partial<PolicePlayer>,
) {
  await patchPolice(ctx, householdId, ({ players }) => {
    const player = players?.[userId] ?? {}
    return {
      players: { ...players, [userId]: { ...player, ...change(player) } },
    }
  })
}

const tell = (ctx: MutationCtx, who: Resident, text: string) =>
  patchCrook(ctx, who, () => ({ news: { text, at: Date.now() } }))

/** Someone who is home and free, and has not just done the same thing. */
async function requireCrook(ctx: MutationCtx, crime: Crime, refusal: string) {
  const caller = await requireHome(ctx)
  const who = { userId: caller.user._id, householdId: caller.household._id }
  const now = Date.now()
  const done = caller.household.police?.players?.[who.userId]?.done
  if (coolingDown(done, crime, now)) throw new ConvexError(refusal)
  await patchCrook(ctx, who, () => ({ done: { ...done, [crime]: now } }))
  return { ...caller, who, now }
}

/** Notes an offence. When it is one too many, the police set off. */
export async function commit(ctx: MutationCtx, who: Resident, kind: string) {
  await offend(ctx, who.userId, kind)
  const home = await ctx.db.get('households', who.householdId)
  const offences = home?.players?.[who.userId]?.offences
  if (heatOf(offences, Date.now()) >= VISIT_FROM_POINTS)
    await ctx.scheduler.runAfter(TURN_UP_MS, internal.police.turnUp, who)
}

/** Somebody has called the police about a player who fishes where they may not. */
export async function reportFishing(
  ctx: MutationCtx,
  who: Resident,
  text: string,
  kind: 'fishing' | 'poaching' = 'fishing',
) {
  await tell(ctx, who, text)
  await commit(ctx, who, kind)
}

/** Whether they would come for that, and are not already on it. */
export function canReport(
  household: Doc<'households'>,
  userId: Id<'users'>,
): boolean {
  const offences = household.players?.[userId]?.offences
  return (
    isHere(arrivedIn(household), 'police') &&
    !household.police?.visit &&
    !stillHeldAgainst(offences, Date.now()).some(({ kind }) =>
      ['fishing', 'poaching'].includes(kind),
    )
  )
}

/** Tells a player something, wherever they are. */
export { tell as tellPlayer }

/** Sends the police to someone who is playing, free and guilty enough. */
async function startVisit(ctx: MutationCtx, who: Resident): Promise<boolean> {
  const user = await ctx.db.get('users', who.userId)
  const household = await ctx.db.get('households', who.householdId)
  if (!household || !user?.online || user.householdId !== household._id)
    return false
  const now = Date.now()
  if (household.police?.visit) return false
  // Until they arrive, they only remember.
  if (!isHere(arrivedIn(household), 'police')) return false
  if (doingOf(user, household, now).state !== 'free') return false
  const offences = stillHeldAgainst(
    household.players?.[user._id]?.offences,
    now,
  )
  const heat = heatOf(offences, now)
  if (heat < VISIT_FROM_POINTS) return false
  const kinds = [...new Set(offences.map(({ kind }) => kind))]
  const visit: Visit = {
    at: now,
    suspect: user._id,
    kinds,
    fine: fineFor(heat),
    opened: false,
    excuses: offeredExcuses(kinds, Math.random),
    failed: 0,
  }
  await patchPolice(ctx, household._id, () => ({ visit }))
  await ctx.scheduler.runAfter(
    VISIT_MS + VISIT_GRACE_MS,
    internal.police.giveUp,
    { householdId: household._id, at: now },
  )
  return true
}

export const turnUp = internalMutation({
  args: { userId: v.id('users'), householdId: v.id('households') },
  returns: v.null(),
  handler: async (ctx, who) => {
    await startVisit(ctx, who)
    return null
  },
})

/**
 * Ends a visit for good: whatever they came for is forgiven or paid for. What
 * someone did while they stood there is not.
 */
async function settle(
  ctx: MutationCtx,
  household: Pick<Doc<'households'>, '_id'>,
  { suspect, at: since }: Visit,
  text: string,
  money = 0,
) {
  await patchPlayer(ctx, suspect, ({ offences }) => ({
    offences: offences?.filter(({ at }) => at > since),
  }))
  await patchPolice(ctx, household._id, () => ({ visit: undefined }))
  if (money)
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet - money,
    }))
  await logEvent(ctx, household._id, text, {
    kind: 'police',
    by: suspect,
    ...(money && { money: -money }),
  })
}

/** The end of a visit that nobody ended. */
export const giveUp = internalMutation({
  args: { householdId: v.id('households'), at: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, at }) => {
    const household = await ctx.db.get('households', householdId)
    const visit = household?.police?.visit
    if (!household || visit?.at !== at) return null
    const suspect = await ctx.db.get('users', visit.suspect)
    const seenUntil = suspect && (await seenUntilOf(ctx, suspect))
    // Or later than this, if they have not said goodbye.
    const leftAt = (seenUntil ?? 0) - CHECK_IN_LASTS_MS.closed
    const { state } = suspect
      ? doingOf(suspect, household, Date.now())
      : { state: 'dead' }
    const there =
      suspect?.householdId === householdId &&
      suspect.online &&
      leftAt >= at + VISIT_MS &&
      !household.players?.[suspect._id]?.asleepSince &&
      state === 'free'
    if (!there) {
      // Nobody is punished for a door they could not open. The police remember,
      // and come back another time.
      await patchPolice(ctx, householdId, () => ({ visit: undefined }))
      return null
    }
    const name = suspect.name ?? 'Someone'
    const fine = dearer(visit.fine)
    if (household.wallet >= fine) {
      const text = visit.opened
        ? `The police got bored of waiting for ${name}. The fine did not.`
        : `Nobody opened for the police. The fine fits under the door.`
      await settle(ctx, household, visit, text, fine)
      await tell(
        ctx,
        { userId: suspect._id, householdId },
        `The police left. €${fine} went with them.`,
      )
      return null
    }
    await settle(
      ctx,
      household,
      visit,
      `Herr Brammer let the police in. ${name} went along.`,
    )
    await sendToJail(ctx, suspect._id, JAIL_MS)
    await tell(
      ctx,
      { userId: suspect._id, householdId },
      'Herr Brammer let them in.',
    )
    return null
  },
})

/** The visit the caller is looking at, if the police are still there. */
async function requireVisit(ctx: MutationCtx, at: number) {
  const caller = await requireHome(ctx)
  const visit = caller.household.police?.visit
  if (visit?.at !== at) throw new ConvexError('They have left.')
  const who = { userId: caller.user._id, householdId: caller.household._id }
  return { ...caller, who, visit, mine: visit.suspect === who.userId }
}
const changeVisit = (
  ctx: MutationCtx,
  { _id }: Doc<'households'>,
  visit: Visit,
  change: Partial<Visit>,
) => patchPolice(ctx, _id, () => ({ visit: { ...visit, ...change } }))
const visitArgs = { at: v.number() }

export const open = mutation({
  args: visitArgs,
  returns: v.null(),
  handler: async (ctx, { at }) => {
    const { household, visit } = await requireVisit(ctx, at)
    await changeVisit(ctx, household, visit, { opened: true })
    return null
  },
})

/** Tries an excuse. True if they believe it. */
export const talk = mutation({
  args: { ...visitArgs, excuse: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { at, excuse }) => {
    const { household, visit, mine, name, who } = await requireVisit(ctx, at)
    if (
      !mine ||
      visit.partner === 'told' ||
      visit.failed >= MAX_EXCUSES ||
      !visit.excuses.includes(excuse)
    )
      throw new ConvexError('They have heard enough.')
    if (Math.random() < excuseChance(excuse, visit.kinds)) {
      await settle(
        ctx,
        household,
        visit,
        `${name} talked the police out of it. Nobody knows how.`,
      )
      await tell(ctx, who, 'They believed that.')
      return true
    }
    await changeVisit(ctx, household, visit, {
      failed: visit.failed + 1,
      excuses: visit.excuses.filter((id) => id !== excuse),
      fine: dearer(visit.fine),
    })
    return false
  },
})

export const pay = mutation({
  args: visitArgs,
  returns: v.null(),
  handler: async (ctx, { at }) => {
    const { household, visit, name } = await requireVisit(ctx, at)
    if (household.wallet < visit.fine)
      throw new ConvexError(`You are €${visit.fine - household.wallet} short.`)
    const text = `${name} paid the police. There was a receipt.`
    await settle(ctx, household, visit, text, visit.fine)
    return null
  },
})

export const comeAlong = mutation({
  args: visitArgs,
  returns: v.null(),
  handler: async (ctx, { at }) => {
    const { household, visit, mine, name } = await requireVisit(ctx, at)
    if (!mine) throw new ConvexError('It is not you they want.')
    const text = `${name} went along with the police. For one night.`
    await settle(ctx, household, visit, text)
    await sendToJail(ctx, visit.suspect, JAIL_MS)
    return null
  },
})

/** The partner lies for the suspect. True if it works. */
export const cover = mutation({
  args: visitArgs,
  returns: v.boolean(),
  handler: async (ctx, { at }) => {
    const { household, visit, mine, name, who } = await requireVisit(ctx, at)
    if (mine || visit.partner)
      throw new ConvexError('They have heard enough from you.')
    if (Math.random() < COVER_CHANCE) {
      const text = `${name} lied to the police without blinking. It worked.`
      await settle(ctx, household, visit, text)
      await tell(ctx, who, 'They believed that.')
      await tell(
        ctx,
        { ...who, userId: visit.suspect },
        `${name} lied for you. It worked.`,
      )
      return true
    }
    await changeVisit(ctx, household, visit, {
      partner: 'lied',
      fine: dearer(visit.fine),
    })
    await offend(ctx, who.userId, 'lying')
    return false
  },
})

/** The partner tells on the suspect, who can then only pay or go along. */
export const giveAway = mutation({
  args: visitArgs,
  returns: v.null(),
  handler: async (ctx, { at }) => {
    const { user, household, visit, mine, name } = await requireVisit(ctx, at)
    if (mine || visit.partner)
      throw new ConvexError('They have heard enough from you.')
    await changeVisit(ctx, household, visit, { partner: 'told' })
    await logEvent(
      ctx,
      household._id,
      `${name} told the police everything. They had not even asked.`,
      { kind: 'police', by: user._id },
    )
    return null
  },
})

/** Takes something from the supermarket. Returns it, or null if caught. */
export const steal = mutation({
  args: {},
  returns: v.union(v.null(), v.string()),
  handler: async (ctx) => {
    const { household, name, who } = await requireCrook(
      ctx,
      'steal',
      'The staff still remember your face.',
    )
    const about = { kind: 'crime', by: who.userId }
    if (Math.random() < CAUGHT_CHANCE) {
      await tell(ctx, who, 'Caught. They have your name now.')
      await logEvent(
        ctx,
        household._id,
        `${name} was caught at the supermarket with a tin up each sleeve.`,
        about,
      )
      await commit(ctx, who, 'caught-shoplifting')
      return null
    }
    const { id } = pick(LOOT)
    await patchHousehold(ctx, household, ({ inventory }) => ({
      inventory: { ...inventory, [id]: (inventory[id] ?? 0) + 1 },
    }))
    await tell(ctx, who, 'Nobody looked. Probably.')
    await logEvent(
      ctx,
      household._id,
      `${name} left the supermarket through the entrance.`,
      about,
    )
    await commit(ctx, who, 'shoplifting')
    return id
  },
})

/** Rings a neighbour's bell. What it costs depends on where you are when they open. */
export const ringAndRun = mutation({
  args: { flat: v.number() },
  returns: v.null(),
  handler: async (ctx, { flat }) => {
    const { household, who } = await requireCrook(
      ctx,
      'bell',
      'Give them a minute.',
    )
    await ringBell(ctx, household, flat)
    await tell(ctx, who, 'Run!')
    await ctx.scheduler.runAfter(
      TIME_TO_RUN_OFF_LANDING_MS,
      internal.police.lookOut,
      who,
    )
    return null
  },
})

/** The neighbour opens the door and looks. */
export const lookOut = internalMutation({
  args: { userId: v.id('users'), householdId: v.id('households') },
  returns: v.null(),
  handler: async (ctx, who) => {
    const user = await playerWithSpot(ctx, who.userId)
    if (user?.householdId !== who.householdId) return null
    const seen = user.spot?.place === 'stairs'
    const watched = !seen && Math.random() < GRANDMA_CHANCE
    await tell(
      ctx,
      who,
      seen
        ? 'They opened. You were still there.'
        : watched
          ? 'You got away. Grandma saw you.'
          : 'You got away.',
    )
    if (seen || watched) await commit(ctx, who, 'bell-prank')
    return null
  },
})

export const takeCone = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household, name, who } = await requireCrook(
      ctx,
      'cone',
      'Let them put out new ones first.',
    )
    const cones = household.police?.cones ?? 0
    if (cones >= MAX_CONES)
      throw new ConvexError('That is enough cones for one home.')
    await patchPolice(ctx, household._id, () => ({ cones: cones + 1 }))
    await logEvent(
      ctx,
      household._id,
      `${name} took a traffic cone. The hole is on its own now.`,
      { kind: 'crime', by: who.userId },
    )
    await commit(ctx, who, 'cone-theft')
    return null
  },
})

export const paint = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household, name, who, now } = await requireCrook(
      ctx,
      'paint',
      'The paint is still wet.',
    )
    await patchPolice(ctx, household._id, () => ({ paintedAt: now }))
    await logEvent(
      ctx,
      household._id,
      `${name} painted ${household.petName} on a power box. The ears are good.`,
      { kind: 'crime', by: who.userId },
    )
    await commit(ctx, who, 'graffiti')
    return null
  },
})

export const playMusic = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household, user, now } = await requireCrook(
      ctx,
      'music',
      'Your ears need a minute.',
    )
    await patchPolice(ctx, household._id, () => ({
      music: { by: user._id, at: now },
    }))
    await ctx.scheduler.runAfter(NOISE_AFTER_MS, internal.police.complain, {
      householdId: household._id,
      at: now,
    })
    return null
  },
})

export const stopMusic = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await requireHousehold(ctx)
    await patchPolice(ctx, household._id, () => ({ music: undefined }))
    return null
  },
})

/** Somebody downstairs has had enough of the music, if it still plays. So has the pet. */
export const complain = internalMutation({
  args: { householdId: v.id('households'), at: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, at }) => {
    const household = await ctx.db.get('households', householdId)
    const music = household?.police?.music
    if (!household || music?.at !== at) return null
    const quiet = isQuietTime(at)
    const who = { userId: music.by, householdId }
    for (const { _id } of await usersIn(ctx, householdId))
      await tell(
        ctx,
        { userId: _id, householdId },
        quiet
          ? 'Someone bangs on the wall. It is quiet time.'
          : 'Someone bangs on the wall.',
      )
    await leaveUpsetPetAlone(ctx, household)
    await ctx.scheduler.runAfter(
      CARETAKER_AFTER_MS,
      internal.police.fetchCaretaker,
      { householdId, at },
    )
    await logEvent(
      ctx,
      householdId,
      quiet
        ? 'Loud music in quiet hours. The whole house knows the song now.'
        : 'Loud music. Herr Brammer wrote down the time.',
      { kind: 'crime', by: music.by },
    )
    await commit(ctx, who, quiet ? 'noise-at-night' : 'noise')
    return null
  },
})

/** The bang on the wall did not help. */
export const fetchCaretaker = internalMutation({
  args: { householdId: v.id('households'), at: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, at }) => {
    const household = await ctx.db.get('households', householdId)
    if (household?.police?.music?.at === at)
      await complainAboutMusic(ctx, household)
    return null
  },
})

/** Someone who sits in a cell right now, and until when. */
async function requirePrisoner(ctx: MutationCtx) {
  const { user, household } = await requireHousehold(ctx)
  const { state, until } = doingOf(user, household, Date.now())
  if (state !== 'jail' || !until) throw new ConvexError('You are free. Go.')
  const who = { userId: user._id, householdId: household._id }
  return { household, who, until }
}

/** One more line on the wall of the cell. They stay for the next time. */
export const scratch = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await requirePrisoner(ctx)
    const marks = household.police?.marks ?? 0
    if (marks >= MAX_MARKS) throw new ConvexError('The wall is full.')
    await patchPolice(ctx, household._id, () => ({ marks: marks + 1 }))
    return null
  },
})

/** Plays a tune back on the harmonica. A good one gets you out a little sooner. */
export const playTune = mutation({
  args: { notes: v.array(v.number()) },
  returns: v.null(),
  handler: async (ctx, { notes }) => {
    const { household, who, until } = await requirePrisoner(ctx)
    const cell = household.police?.players?.[who.userId]?.cell
    const next = nextTune(cell, until)
    if (next.notes.join() !== notes.join())
      throw new ConvexError('That was a different song.')
    const bonus = next.round < MAX_TUNES ? TUNE_SHORTENS_JAIL_MS : 0
    const jailUntil = Math.max(Date.now(), until - bonus)
    await patchPlayer(ctx, who.userId, { jailUntil })
    await patchCrook(ctx, who, () => ({
      cell: {
        until: jailUntil,
        tunes: Math.min(next.round + 1, MAX_TUNES),
        notes: next.notes,
        at: Date.now(),
      },
    }))
    return null
  },
})

/** Buys the partner out. */
export const bail = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    const players = await usersIn(ctx, household._id)
    const partner = players.find(({ _id }) => _id !== user._id)
    const until = partner && household.players?.[partner._id]?.jailUntil
    if (!partner || !until || until <= now)
      throw new ConvexError('Nobody of yours is in there.')
    const price = bailFor(until - now)
    if (household.wallet < price)
      throw new ConvexError(`You are €${price - household.wallet} short.`)
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet - price,
    }))
    await patchPlayer(ctx, partner._id, { jailUntil: undefined })
    await tell(
      ctx,
      { userId: partner._id, householdId: household._id },
      `${name} paid your bail.`,
    )
    await logEvent(
      ctx,
      household._id,
      `${name} bailed out ${partner.name ?? 'someone'}. This will come up again.`,
      { kind: 'police', by: user._id, money: -price },
    )
    return null
  },
})

const nullable = v.union(v.null(), v.number())

/**
 * Everything the police know about your flat. The caller passes it, so this
 * never reads `users` and does not run again when somebody walks.
 */
export const view = homeView({
  returns: v.object({
    visit: v.union(v.null(), visitValidator),
    musicAt: nullable,
    cones: v.number(),
    paintedAt: nullable,
    marks: v.number(),
    /** When somebody in the street last told on you. See witnesses.ts. */
    toldAt: nullable,
    news: v.union(v.null(), v.object({ text: v.string(), at: v.number() })),
    /** The harmonica of whoever played it last, for whoever is near. */
    cells: v.array(
      v.object({
        userId: v.id('users'),
        until: v.number(),
        tunes: v.number(),
        notes: v.array(v.number()),
        at: v.number(),
      }),
    ),
  }),
  of: (home, userId) => {
    const { visit, music, cones, paintedAt, marks, players } = home.police ?? {}
    return {
      visit: visit ?? null,
      musicAt: music?.at ?? null,
      cones: cones ?? 0,
      paintedAt: paintedAt ?? null,
      marks: marks ?? 0,
      toldAt: players?.[userId]?.done?.[TOLD_ON_NOTE] ?? null,
      news: players?.[userId]?.news ?? null,
      cells: home.residents.flatMap((one) => {
        const cell = players?.[one]?.cell
        return cell ? [{ userId: one, ...cell }] : []
      }),
    }
  },
})
export const current = homeQuery(view)

export const hooks: Hooks<'police'> = {
  // For offences from elsewhere, and for whoever was away the last time.
  event: async (ctx, { householdId }) => {
    for (const { _id } of await usersIn(ctx, householdId))
      if (await startVisit(ctx, { userId: _id, householdId })) return true
    return false
  },
  movingOut: async (ctx, { userId, householdId }) => {
    const home = await ctx.db.get('households', householdId)
    const { visit, music, players } = home?.police ?? {}
    const { [userId]: leaver, ...staying } = players ?? {}
    await patchPolice(ctx, householdId, () => ({
      visit: visit?.suspect === userId ? undefined : visit,
      music: music?.by === userId ? undefined : music,
      players: staying,
    }))
    return { done: leaver?.done, cell: leaver?.cell }
  },
  movedIn: async (ctx, who, kept) => {
    if (!kept) return
    const { done, cell } = kept
    await patchCrook(ctx, who, () => ({ done, cell }))
  },
}
