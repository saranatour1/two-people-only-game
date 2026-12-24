import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { annoyPartner, easeAngerOfBoth } from './anger'
import { rememberDeed } from './favourite'
import { requireHome, requireHousehold, requireOpen } from './lib/access'
import { affectionAfter } from './lib/care'
import { FULL_LEVEL, needLevel } from './lib/catalog'
import { learn } from './lib/cookbook'
import { STRANGER, moodOf } from './lib/people'
import { doingOf } from './lib/doing'
import type { Hooks } from './lib/features'
import {
  FRONT_DOOR,
  MISSING_LASTS_MS,
  PET_WITNESSES,
  maySlipOut,
  newTrail,
} from './lib/missing'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { petPlace, requirePet } from './lib/pet'
import { offend } from './lib/players'
import { residentsOf } from './lib/residents'
import * as rules from './lib/walkies'
import type { Ends, Happening, Lost, Walk } from './lib/walkies'
import { refresh } from './sleep'
import { playerWithSpot } from './lib/whereabouts'
import { homeQuery, homeView } from './lib/homeView'

type Household = Doc<'households'>
type Home = Infer<typeof rules.home>
type Stroll = NonNullable<Home['stroll']>

/** Works from what is stored now, so two changes in one mutation both count. */
export const patchWalkies = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (walkies: Home) => Partial<Home>,
) =>
  patchHousehold(ctx, { _id: householdId }, ({ walkies = {} }) => ({
    walkies: { ...walkies, ...change(walkies) },
  }))

const patchStroll = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: Partial<Stroll>,
) =>
  patchWalkies(ctx, householdId, ({ stroll }) => ({
    stroll: { ...stroll, ...change },
  }))

const patchWalk = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: Partial<Walk>,
) =>
  patchWalkies(ctx, householdId, ({ walk }) => ({
    walk: walk && { ...walk, ...change },
  }))

const between = (least: number, most: number) =>
  least + Math.random() * (most - least)

/** Everything the browser may know. Never reads `users`, like players.current. */
export const view = homeView({
  returns: v.object({
    walk: v.union(v.null(), rules.walkValidator),
    // Where it hides as well: its voice gets louder on the way there.
    lost: v.union(v.null(), rules.lostValidator),
    piles: v.array(rules.pileValidator),
    stroll: rules.strollValidator,
  }),
  of: (home) => {
    const { petAt, walkies } = home
    return {
      walk: rules.walkOf(petAt, walkies),
      lost: rules.lostOf(petAt, walkies),
      piles: walkies?.piles ?? [],
      stroll: walkies?.stroll ?? {},
    }
  },
})
export const current = homeQuery(view)

/** Puts the pet on the lead of a player, and keeps an eye on them. */
async function setOut(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  by: Id<'users'>,
  how: Walk['how'],
  last?: Walk['last'],
) {
  const id = crypto.randomUUID()
  await patchHousehold(ctx, { _id: householdId }, ({ care }) => ({
    petAt: { at: 'out', userId: by },
    ...(care?.held && { care: { ...care, held: undefined } }),
  }))
  await patchWalkies(ctx, householdId, () => ({
    walk: { id, by, at: Date.now(), how, seen: [], ...(last && { last }) },
    lost: undefined,
  }))
  await ctx.scheduler.runAfter(
    rules.FIRST_HAPPENING_MS,
    internal.walkies.lookAfter,
    {
      householdId,
      id,
    },
  )
}

const spotOf = ({ spot }: Doc<'users'>) => spot && { x: spot.x, z: spot.z }

export const start = mutation({
  args: { how: rules.howValidator },
  returns: v.null(),
  handler: async (ctx, { how }) => {
    const { user, household } = await requireHome(ctx)
    const { petName, species, care } = household
    requirePet(household)
    const petAt = petPlace(household)
    if (petAt.at === 'lap' && petAt.userId !== user._id)
      throw new ConvexError(`${petName} is on a lap. Good luck.`)
    if ((care?.held?.until ?? 0) > Date.now())
      throw new ConvexError(`Somebody is stroking ${petName}.`)
    if (how === 'carrier' && species !== 'cat')
      throw new ConvexError(`${petName} has legs.`)
    await setOut(ctx, household._id, user._id, how, spotOf(user))
    return null
  },
})

/** Ends a walk at home, and tells the diary. Does nothing the second time. */
async function endWalk(
  ctx: MutationCtx,
  household: Household,
  walk: Walk,
  walker: Doc<'users'> | null,
) {
  const now = Date.now()
  if (walk.now?.kind === 'pile' && !walk.now.ends && walker?.online)
    await leavePile(ctx, household._id, walk, walk.now)
  const { fun, joy } = rules.worthOfWalk(walk, now)
  const { needs } = household
  const raised = {
    level: Math.max(
      needLevel('fun', needs.fun, now),
      Math.min(FULL_LEVEL, needLevel('fun', needs.fun, now) + fun),
    ),
    at: now,
  }
  await patchWalkies(ctx, household._id, () => ({ walk: undefined }))
  await patchHousehold(ctx, household, ({ needs, care }) => ({
    petAt: { at: 'flat' },
    ...(fun > 0 && { needs: { ...needs, fun: raised } }),
    ...(joy !== 0 && {
      care: { ...care, affection: affectionAfter(care?.affection, joy, now) },
    }),
  }))
  if (fun > 0) {
    await scheduleNeedAlarm(ctx, household._id, 'fun', raised)
    await rememberDeed(ctx, household._id, walk.by, 'walked')
    await learn(ctx, { householdId: household._id, userId: walk.by }, 'walk')
  }
  const line = rules.diaryLine(
    walk,
    { walker: walker?.name ?? 'Someone', pet: household.petName },
    now,
  )
  if (line)
    await logEvent(ctx, household._id, line, { kind: 'walk', by: walk.by })
}

export const comeHome = mutation({
  args: { id: v.string() },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    // Not `requireHome`: a shift ends it as well.
    const { user, household } = await requireHousehold(ctx)
    const walk = rules.walkOf(household.petAt, household.walkies)
    if (walk?.id === id && walk.by === user._id)
      await endWalk(ctx, household, walk, user)
    return null
  },
})

/** Looks after a walk while it lasts, and lets something happen on it. */
export const lookAfter = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household || household.walkies?.walk?.id !== id) return null
    const walk = rules.walkOf(household.petAt, household.walkies)
    // Jail, a death or a new home has taken the pet off the lead.
    if (!walk) {
      await patchWalkies(ctx, householdId, () => ({ walk: undefined }))
      return null
    }
    const walker = await playerWithSpot(ctx, walk.by)
    const now = Date.now()
    const isOut =
      walker?.householdId === householdId &&
      walker.online &&
      doingOf(walker, household, now).state === 'free' &&
      (walker.spot?.place !== 'flat' || now - walk.at < rules.SETTLE_IN_MS)
    if (!isOut) {
      await endWalk(ctx, household, walk, walker)
      return null
    }
    const { spot } = walker
    const walks = spot !== undefined && rules.hasWalked(walk, spot)
    if (walks)
      await patchWalk(ctx, householdId, {
        last: { x: spot.x, z: spot.z },
        movedAt: now,
      })
    else if (rules.isIdle(walk, now)) {
      await endWalk(ctx, household, walk, walker)
      return null
    }
    const kind = rules.rollKind(
      household.species,
      {
        last: walk.now?.kind,
        hands: household.walkies.stroll?.hands !== undefined,
      },
      Math.random,
    )
    // Whoever stands still is left alone, and does not get rich.
    if (
      kind &&
      walks &&
      walk.how === 'lead' &&
      (walk.now?.until ?? 0) <= now &&
      rules.isStrolling(spot)
    )
      await happens(ctx, householdId, spot, {
        kind,
        ...(kind === 'meet' && {
          who: rules.rollStranger(walk.with, Math.random),
        }),
      })
    await ctx.scheduler.runAfter(
      between(rules.NEXT_HAPPENING_MS.least, rules.NEXT_HAPPENING_MS.most),
      internal.walkies.lookAfter,
      { householdId, id },
    )
    return null
  },
})

/** Lets something happen where the walker is. */
async function happens(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  { x, z, turn }: { x: number; z: number; turn: number },
  what: Pick<Happening, 'kind' | 'who'>,
) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const until = now + rules.LASTS_MS[what.kind]
  await patchWalk(ctx, householdId, {
    now: { ...what, id, at: now, until, x, z, turn },
    ...(what.who === 'bismarck' && { metAt: now }),
    ...(what.who && what.who !== 'bismarck' && { with: what.who }),
  })
  await ctx.scheduler.runAt(until, internal.walkies.timeIsUp, {
    householdId,
    id,
  })
}

/** Somebody will step in it. */
async function leavePile(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  { by }: Walk,
  { x, z, turn, at }: Happening,
) {
  await patchWalkies(ctx, householdId, ({ piles }) => ({
    piles: [...(piles ?? []), { x, z, turn, at }]
      .filter((pile) => Date.now() - pile.at < rules.PILE_STAYS_MS)
      .slice(-rules.MAX_PILES),
  }))
  await offend(ctx, by, 'pile')
}

/** Settles what is happening. */
async function finish(
  ctx: MutationCtx,
  household: Household,
  walk: Walk,
  now: Happening,
  ends: Ends,
) {
  if (ends === 'bolted') return await runsOff(ctx, household, walk, now)
  // Being pulled along does not count as walking.
  const spot = (await playerWithSpot(ctx, walk.by))?.spot
  await patchWalk(ctx, household._id, {
    ...(spot && { last: { x: spot.x, z: spot.z } }),
    now: { ...now, ends, until: Date.now() + rules.ENDING_MS },
    seen: [...walk.seen, ends].slice(-20),
    ...(ends === 'carried' &&
      rules.withWayOfCarrying(walk, 'carrier', Date.now())),
  })
  if (ends === 'left') await leavePile(ctx, household._id, walk, now)
  if (ends === 'dug') {
    const money = 1 + Math.floor(Math.random() * rules.MAX_DUG_A_DAY)
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + money,
    }))
    await patchWalkies(ctx, household._id, ({ dug }) => {
      const today = rules.dugToday(dug, Date.now())
      return { dug: { ...today, money: today.money + money } }
    })
    await logEvent(
      ctx,
      household._id,
      `${household.petName} dug up €${money}. Finally, a job.`,
      { kind: 'walk', by: walk.by, money },
    )
  }
}

/** What happens if nobody does anything. */
export const timeIsUp = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await ctx.db.get('households', householdId)
    const walk = household && rules.walkOf(household.petAt, household.walkies)
    const now = walk?.now
    if (!household || !walk || now?.id !== id || now.ends) return null
    const ends: Record<Happening['kind'], () => Ends> = {
      smell: () => 'held',
      sit: () => 'waited',
      pile: () => 'left',
      meet: () =>
        rules.rollMeet(
          { tight: Boolean(now.tight), seen: walk.seen },
          Math.random,
        ),
    }
    await finish(ctx, household, walk, now, ends[now.kind]())
    return null
  },
})

/** What the walker does about it. Too late or too early changes nothing. */
export const answer = mutation({
  args: {
    id: v.string(),
    how: v.union(
      v.literal('along'),
      v.literal('hold'),
      v.literal('coax'),
      v.literal('pull'),
      v.literal('carry'),
      v.literal('bag'),
      v.literal('tight'),
      // They went somewhere else, or indoors without the pet.
      v.literal('gone'),
    ),
  },
  returns: v.null(),
  handler: async (ctx, { id, how }) => {
    const { user, household } = await requireHome(ctx)
    const walk = rules.walkOf(household.petAt, household.walkies)
    const now = walk?.now
    if (!walk || walk.by !== user._id || now?.id !== id || now.ends) return null
    const end = (ends: Ends) => finish(ctx, household, walk, now, ends)
    const time = Date.now()
    const { kind, tries = 0, triedAt = 0 } = now
    if (kind === 'smell') {
      if (how === 'along' && time - now.at > 3_000)
        await end(
          rules.rollSmell(
            household.species,
            {
              seen: walk.seen,
              canDig: rules.canDig(household.walkies?.dug, time),
            },
            Math.random,
          ),
        )
      if (how === 'hold') await end(rules.rollHold(Math.random))
    }
    if (kind === 'sit') {
      if (how === 'carry') await end('carried')
      if (
        (how === 'coax' || how === 'pull') &&
        time - triedAt >= rules.COAX_AGAIN_MS
      ) {
        const ends =
          how === 'coax'
            ? rules.rollCoax(tries, Math.random)
            : rules.rollPull(Math.random)
        if (ends) await end(ends)
        else
          await patchWalk(ctx, household._id, {
            now: { ...now, tries: tries + 1, triedAt: time },
          })
      }
    }
    if (kind === 'pile' && how === 'bag') await end('bagged')
    if (kind === 'meet' && how === 'tight')
      await patchWalk(ctx, household._id, { now: { ...now, tight: true } })
    if (how === 'gone') {
      const ends = rules.endWhenWalkerLeaves(now, time)
      if (ends) await end(ends)
      else await patchWalk(ctx, household._id, { now: undefined })
    }
    return null
  },
})

/** Opens the carrier on the way, for a cat that would rather walk. */
export const letOut = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const walk = rules.walkOf(household.petAt, household.walkies)
    if (walk?.by === user._id && walk.how === 'carrier')
      await patchWalk(
        ctx,
        household._id,
        rules.withWayOfCarrying(walk, 'lead', Date.now()),
      )
    return null
  },
})

/** Bismarck is out as well, and wants to know everything. */
export const meetBismarck = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const walk = rules.walkOf(household.petAt, household.walkies)
    const { spot } = user
    const now = Date.now()
    if (!walk || walk.by !== user._id || spot?.place !== 'town') return null
    if ((walk.now?.until ?? 0) > now || walk.how !== 'lead') return null
    if (now - (walk.metAt ?? 0) < rules.MEET_BISMARCK_AGAIN_MS)
      throw new ConvexError('They have only just met.')
    await happens(ctx, household._id, spot, { kind: 'meet', who: 'bismarck' })
    return null
  },
})

/** Takes away what is left of a walk, whoever left it. */
export const cleanUp = mutation({
  args: { at: v.number() },
  returns: v.null(),
  handler: async (ctx, { at }) => {
    const { household } = await requireHome(ctx)
    await patchWalkies(ctx, household._id, ({ piles }) => ({
      piles: piles?.filter((pile) => pile.at !== at),
    }))
    return null
  },
})

// Running off

async function runsOff(
  ctx: MutationCtx,
  household: Household,
  walk: Walk,
  { x, z }: Happening,
) {
  const now = Date.now()
  const walker = await playerWithSpot(ctx, walk.by)
  const spot = walker?.spot?.place === 'town' ? walker.spot : { x, z }
  const from = { x: spot.x, z: spot.z }
  const hideout = rules.rollHideout(from, null, Math.random)
  const lost: Lost = {
    id: crypto.randomUUID(),
    by: walk.by,
    at: now,
    until: now + rules.COMES_HOME_BY_ITSELF_MS,
    from,
    hideout,
    near: rules.roughly(rules.HIDEOUTS[hideout], Math.random),
    bolts: 0,
  }
  await patchHousehold(ctx, household, { petAt: { at: 'lost' } })
  await patchWalkies(ctx, household._id, () => ({ walk: undefined, lost }))
  await ctx.scheduler.runAt(lost.until, internal.walkies.returns, {
    householdId: household._id,
    id: lost.id,
  })
  await annoyPartner(ctx, walk.by, { kind: 'lost' })
  await logEvent(
    ctx,
    household._id,
    `${household.petName} ran off. ${walker?.name ?? 'Someone'} still has the lead.`,
    { kind: 'lost', by: walk.by },
  )
}

/** Nobody had closed the front door properly. Only people in town know more. */
async function slipsOut(ctx: MutationCtx, household: Household) {
  const now = Date.now()
  const known = Object.values(household.people?.known ?? {})
  // One of you is enough, because you can send each other.
  const willing = Object.keys(PET_WITNESSES).filter(
    (id) =>
      known.length === 0 ||
      known.some((folk) => moodOf(folk[id] ?? STRANGER) !== 'fedUp'),
  )
  const hideout = rules.rollHideout(FRONT_DOOR, null, Math.random, 8)
  const lost: Lost = {
    id: crypto.randomUUID(),
    at: now,
    until: now + MISSING_LASTS_MS,
    from: FRONT_DOOR,
    hideout,
    near: rules.roughly(rules.HIDEOUTS[hideout], Math.random),
    bolts: 0,
    trail: newTrail(willing, Math.random),
  }
  await patchHousehold(ctx, household, { petAt: { at: 'lost' } })
  await patchWalkies(ctx, household._id, () => ({ lost, slippedAt: now }))
  await ctx.scheduler.runAt(lost.until, internal.walkies.returns, {
    householdId: household._id,
    id: lost.id,
  })
  await logEvent(
    ctx,
    household._id,
    `${household.petName} slipped out. The front door was not quite shut.`,
    { kind: 'lost' },
  )
}

/** Hunger is stronger than freedom. Runs whether anybody is there or not. */
export const returns = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await ctx.db.get('households', householdId)
    const lost = household && rules.lostOf(household.petAt, household.walkies)
    if (!household || lost?.id !== id) return null
    await patchWalkies(ctx, householdId, () => ({ lost: undefined }))
    await patchHousehold(ctx, household, { petAt: { at: 'flat' } })
    await logEvent(
      ctx,
      householdId,
      `${household.petName} came home alone and will not say where it was.`,
      { kind: 'lost' },
    )
    return null
  },
})

/** Somebody came too fast. A cat runs on, once. */
export const startle = mutation({
  args: { id: v.string(), bolts: v.number() },
  returns: v.null(),
  handler: async (ctx, { id, bolts }) => {
    const { household } = await requireHome(ctx)
    const lost = rules.lostOf(household.petAt, household.walkies)
    if (household.species !== 'cat' || lost?.id !== id) return null
    // Both of you came running, and it only ran from one.
    if (lost.bolts !== bolts || bolts >= rules.MAX_BOLTS) return null
    const from = rules.HIDEOUTS[lost.hideout]
    const hideout = rules.rollHideout(from, lost.hideout, Math.random)
    await patchWalkies(ctx, household._id, () => ({
      lost: {
        ...lost,
        at: Date.now(),
        from: { x: from.x, z: from.z },
        hideout,
        near: rules.roughly(rules.HIDEOUTS[hideout], Math.random),
        bolts: bolts + 1,
      },
    }))
    return null
  },
})

/** Whoever finds it takes the lead. */
export const find = mutation({
  args: { id: v.string() },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const { user, household, name } = await requireHome(ctx)
    const { petName } = household
    const lost = rules.lostOf(household.petAt, household.walkies)
    if (lost?.id !== id) throw new ConvexError(`${petName} is not lost.`)
    const place = { ...rules.HIDEOUTS[lost.hideout], place: 'town' }
    if (!user.spot || !rules.isWithin(place, user.spot, rules.FIND_REACH))
      throw new ConvexError(`${petName} is not here.`)
    await setOut(ctx, household._id, user._id, 'lead', spotOf(user))
    // Nobody is thanked for finding what they let run off.
    if (lost.trail) await rememberDeed(ctx, household._id, user._id, 'found')
    await logEvent(
      ctx,
      household._id,
      `${name} found ${petName}. ${petName} was not impressed.`,
      { kind: 'found', by: user._id },
    )
    return null
  },
})

// Strolling

/** The partner, if they are out in town as well and close by. */
async function besideMe(
  ctx: MutationCtx,
  household: Household,
  user: Doc<'users'>,
  metres: number,
) {
  const partner = (await residentsOf(ctx, household._id)).find(
    ({ _id }) => _id !== user._id,
  )
  return partner?.online &&
    partner.spot &&
    user.spot?.place === 'town' &&
    rules.isWithin(user.spot, partner.spot, metres) &&
    doingOf(partner, household, Date.now()).state === 'free'
    ? partner
    : null
}

/** Holds out a hand, or takes the one that is held out already. */
export const takeHand = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const partner = await besideMe(ctx, household, user, rules.ARMS_LENGTH)
    if (!partner) throw new ConvexError('Your hands do not reach that far.')
    const now = Date.now()
    const { offer } = household.walkies?.stroll ?? {}
    const isOffered =
      offer?.by === partner._id && now - offer.at < rules.HAND_HELD_OUT_MS
    await patchStroll(
      ctx,
      household._id,
      isOffered
        ? {
            offer: undefined,
            hands: { lead: partner._id, follow: user._id, at: now },
          }
        : { offer: { by: user._id, at: now }, hands: undefined },
    )
    return null
  },
})

export const letGo = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { household } = await requireHousehold(ctx)
    await patchStroll(ctx, household._id, {
      offer: undefined,
      hands: undefined,
    })
    return null
  },
})

/** Hand in hand or on one bench, nobody stays angry. The browser asks now and then. */
export const together = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const { hands, easedAt = 0 } = household.walkies?.stroll ?? {}
    const now = Date.now()
    if (now - easedAt < rules.STROLL_EASES_EVERY_MS) return null
    const partner = await besideMe(ctx, household, user, rules.ARMS_LENGTH)
    if (!partner?.spot || !user.spot) return null
    if (!hands && !rules.onOneBench(user.spot, partner.spot)) return null
    await patchStroll(ctx, household._id, { easedAt: now })
    // Taking a hand is only the start of it.
    if (easedAt || now - (hands?.at ?? 0) > rules.STROLL_EASES_EVERY_MS / 2)
      await easeAngerOfBoth(ctx, household._id, rules.EASE)
    return null
  },
})

/** Coffee to go, for you and for a partner who came along. */
export const buyCoffee = mutation({
  args: { both: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { both }) => {
    const { user, household } = await requireHome(ctx)
    const cafe = { ...rules.CAFE, place: 'town' }
    if (!user.spot || !rules.isWithin(cafe, user.spot, rules.CAFE_REACH))
      throw new ConvexError('The café is over there.')
    requireOpen('cafe')
    const partner = both
      ? await besideMe(ctx, household, user, rules.CAFE_REACH)
      : null
    if (both && !partner) throw new ConvexError('They have left.')
    const cups = [user, ...(partner ? [partner] : [])]
    const price = cups.length * rules.COFFEE_PRICE
    if (household.wallet < price)
      throw new ConvexError('Not even enough for coffee.')
    const now = Date.now()
    const last = household.walkies?.stroll?.coffee
    if (last && now - last.at < rules.COFFEE_AGAIN_MS)
      throw new ConvexError('No more coffee for now. Look at your hands.')
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet - price,
    }))
    await patchStroll(ctx, household._id, {
      coffee: { at: now, cups: cups.map(({ _id }) => _id) },
    })
    for (const { _id } of cups)
      await refresh(
        ctx,
        { userId: _id, householdId: household._id },
        rules.COFFEE_ENERGY,
      )
    if (partner)
      await easeAngerOfBoth(ctx, household._id, rules.COFFEE_EASES_ANGER)
    await logEvent(
      ctx,
      household._id,
      partner
        ? `${user.name ?? 'Someone'} bought two coffees. One was for ${partner.name ?? 'someone'}.`
        : `${user.name ?? 'Someone'} bought a coffee. One.`,
      { kind: 'coffee', by: user._id, money: -price },
    )
    return null
  },
})

export const hooks: Hooks<'walkies'> = {
  event: async (ctx, { householdId }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household || !maySlipOut(household, Date.now())) return false
    await slipsOut(ctx, household)
    return true
  },
  // The pet goes home by itself. See petPlaceWithout.
  movingOut: async (ctx, { userId, householdId }) => {
    await patchWalkies(ctx, householdId, ({ walk }) => ({
      walk: walk?.by === userId ? undefined : walk,
      stroll: undefined,
    }))
    return undefined
  },
}
