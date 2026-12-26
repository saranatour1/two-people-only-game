import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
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
import { logEvent, scheduleNeedAlarm } from './lib/house'
import { petPlace, requirePet } from './lib/pet'
import { offend } from './lib/players'
import { residentsOf } from './lib/residents'
import * as rules from './lib/walkies'
import type { Ends, Happening, Lost, Walk } from './lib/walkies'
import { refresh } from './sleep'
import { homeQuery, homeView } from './lib/homeView'
import { playerOf, playerWithSpot } from './lib/users'
import type { Player } from './lib/users'
import type { Spotted } from './lib/coordinates'
import { getHousehold, patchHousehold } from './lib/household'
import type { Household } from './lib/household'

type Home = Infer<typeof rules.home>
type Stroll = NonNullable<Home['stroll']>

export const patchWalkies = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (walkies: Home) => Partial<Home>,
) =>
  patchHousehold(ctx, { _id: householdId }, 'walkies', ({ walkies = {} }) => ({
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

export const view = homeView(['petAt', 'walkies'], (home) => {
  const { petAt, walkies } = home
  return {
    walk: rules.walkOf(petAt, walkies),
    lost: rules.lostOf(petAt, walkies),
    piles: walkies?.piles ?? [],
    stroll: walkies?.stroll ?? {},
  }
})
export const current = homeQuery(view)

async function setOut(
  ctx: MutationCtx,
  householdId: Id<'households'>,
  by: Id<'users'>,
  how: Walk['how'],
  last?: Walk['last'],
) {
  const id = crypto.randomUUID()
  await patchHousehold(ctx, { _id: householdId }, 'care', ({ care }) => ({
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

const spotOf = ({ spot }: Spotted) => spot && { x: spot.x, z: spot.z }

export const start = mutation({
  args: { how: rules.howValidator },
  handler: async (ctx, { how }) => {
    const { user, household } = await requireHome(ctx, 'bath', 'care', 'petAt')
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

async function endWalk(
  ctx: MutationCtx,
  household: Household<'needs'>,
  walk: Walk,
  walker: Player | null,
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
  await patchHousehold(ctx, household, 'needs', 'care', ({ needs, care }) => ({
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
  handler: async (ctx, { id }) => {
    const { user, household } = await requireHousehold(
      ctx,
      'walkies',
      'petAt',
      'needs',
    )
    const walk = rules.walkOf(household.petAt, household.walkies)
    if (walk?.id === id && walk.by === user._id)
      await endWalk(ctx, household, walk, await playerOf(ctx, user._id))
    return null
  },
})

export const lookAfter = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await getHousehold(
      ctx,
      householdId,
      'players',
      'walkies',
      'petAt',
      'needs',
    )
    if (!household || household.walkies?.walk?.id !== id) return null
    const walk = rules.walkOf(household.petAt, household.walkies)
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

async function finish(
  ctx: MutationCtx,
  household: Household,
  walk: Walk,
  now: Happening,
  ends: Ends,
) {
  if (ends === 'bolted') return await runsOff(ctx, household, walk, now)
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

export const timeIsUp = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await getHousehold(ctx, householdId, 'walkies', 'petAt')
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
      v.literal('gone'),
    ),
  },
  handler: async (ctx, { id, how }) => {
    const { user, household } = await requireHome(ctx, 'walkies', 'petAt')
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

export const letOut = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx, 'walkies', 'petAt')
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

export const meetBismarck = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx, 'walkies', 'petAt')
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

export const cleanUp = mutation({
  args: { at: v.number() },
  handler: async (ctx, { at }) => {
    const { household } = await requireHome(ctx)
    await patchWalkies(ctx, household._id, ({ piles }) => ({
      piles: piles?.filter((pile) => pile.at !== at),
    }))
    return null
  },
})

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

async function slipsOut(ctx: MutationCtx, household: Household<'people'>) {
  const now = Date.now()
  const known = Object.values(household.people?.known ?? {})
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

export const returns = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await getHousehold(ctx, householdId, 'walkies', 'petAt')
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

export const startle = mutation({
  args: { id: v.string(), bolts: v.number() },
  handler: async (ctx, { id, bolts }) => {
    const { household } = await requireHome(ctx, 'walkies', 'petAt')
    const lost = rules.lostOf(household.petAt, household.walkies)
    if (household.species !== 'cat' || lost?.id !== id) return null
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

export const find = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const { user, household, name } = await requireHome(ctx, 'walkies', 'petAt')
    const { petName } = household
    const lost = rules.lostOf(household.petAt, household.walkies)
    if (lost?.id !== id) throw new ConvexError(`${petName} is not lost.`)
    const place = { ...rules.HIDEOUTS[lost.hideout], place: 'town' }
    if (!user.spot || !rules.isWithin(place, user.spot, rules.FIND_REACH))
      throw new ConvexError(`${petName} is not here.`)
    await setOut(ctx, household._id, user._id, 'lead', spotOf(user))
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

async function besideMe(
  ctx: MutationCtx,
  household: Household<'players'>,
  user: Spotted,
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

export const takeHand = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx, 'walkies')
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
  handler: async (ctx) => {
    const { household } = await requireHousehold(ctx)
    await patchStroll(ctx, household._id, {
      offer: undefined,
      hands: undefined,
    })
    return null
  },
})

export const together = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx, 'walkies')
    const { hands, easedAt = 0 } = household.walkies?.stroll ?? {}
    const now = Date.now()
    if (now - easedAt < rules.STROLL_EASES_EVERY_MS) return null
    const partner = await besideMe(ctx, household, user, rules.ARMS_LENGTH)
    if (!partner?.spot || !user.spot) return null
    if (!hands && !rules.onOneBench(user.spot, partner.spot)) return null
    await patchStroll(ctx, household._id, { easedAt: now })
    if (easedAt || now - (hands?.at ?? 0) > rules.STROLL_EASES_EVERY_MS / 2)
      await easeAngerOfBoth(ctx, household._id, rules.EASE)
    return null
  },
})

export const buyCoffee = mutation({
  args: { both: v.boolean() },
  handler: async (ctx, { both }) => {
    const { user, household } = await requireHome(ctx, 'walkies')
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
    const household = await getHousehold(
      ctx,
      householdId,
      'bath',
      'care',
      'favourite',
      'walkies',
      'people',
      'lastReaction',
      'petAt',
    )
    if (!household || !maySlipOut(household, Date.now())) return false
    await slipsOut(ctx, household)
    return true
  },
  movingOut: async (ctx, { userId, householdId }) => {
    await patchWalkies(ctx, householdId, ({ walk }) => ({
      walk: walk?.by === userId ? undefined : walk,
      stroll: undefined,
    }))
    return undefined
  },
}
