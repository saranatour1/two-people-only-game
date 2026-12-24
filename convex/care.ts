import { ConvexError, v } from 'convex/values'
import { api, internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { Infer } from 'convex/values'
import type { MutationCtx } from './_generated/server'
import { feelAboutPet } from './anger'
import { bothOnSofa, rememberDeed } from './favourite'
import { requireHome, requireHousehold } from './lib/access'
import { prefersBox } from './lib/box'
import {
  TIME_TO_COME_AFTER_ALL_MS,
  LEFT_ALONE_MS,
  DAY_OFF_AFTER_EXCUSE_MS,
  FINE,
  HOLD_MS,
  BACK_ON_LAP_AFTER_MS,
  LAP_JOY,
  LAP_LOST,
  STAYS_ON_LAP_MS,
  DAY_OFF_AFTER_OWN_CALL_MS,
  OWN_SICK_PAY,
  RING_MS,
  SICK_PAY_SHARE,
  STROKE_EVERY_MS,
  TRUST,
  CALL_BOSS_AGAIN_MS,
  affectionAfter,
  answerToCall,
  answerValidator,
  beckonValidator,
  beckonedBy,
  chanceBossBelieves,
  callValidator,
  callsValidator,
  excuseValidator,
  feelingValidator,
  keeps,
  heldAt,
  heldSpot,
  heldValidator,
  bossMayCall,
  placeValidator,
  rollLovedAndHatedPlace,
  sitsOnSofa,
  afterStroke,
  trustAfter,
  tubeValidator,
  withExcuse,
} from './lib/care'
import { MAX_PLAYERS, NEED_ALARM_LEVEL, SHIFTS, needLevel } from './lib/catalog'
import { doingOf, isGone } from './lib/doing'
import { jobClosed } from './lib/hours'
import { isTimeForSofa } from './lib/favourite'
import type { Hooks } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { logEvent, patchHousehold } from './lib/house'
import { petPlace, requirePet, washOf } from './lib/pet'
import { SOOTHES, annoyedBy, soothed } from './lib/petAnger'
import { isBig } from './lib/petLooks'
import { usersIn } from './lib/residents'
import { trickValidator, trickWithout } from './lib/trick'
import { homeQuery, homeView } from './lib/homeView'

/** A stroke that is only nice is forgotten at once. */
const DEED_FOR_FEELING = {
  loves: 'stroked',
  hates: 'hated',
  enough: 'enough',
} as const

type Care = NonNullable<Doc<'households'>['care']>
type Player = NonNullable<Care['players']>[Id<'users'>]
type Home = Pick<Doc<'households'>, '_id'>

/** Works from what is stored now, so two hands on one pet both count. */
const patchCare = (
  ctx: MutationCtx,
  home: Home,
  change: (care: Care) => Partial<Care>,
) =>
  patchHousehold(ctx, home, ({ care = {} }) => ({
    care: { ...care, ...change(care) },
  }))

const patchMine = (
  ctx: MutationCtx,
  home: Home,
  userId: Id<'users'>,
  change: (mine: Player) => Partial<Player>,
) =>
  patchCare(ctx, home, ({ players }) => {
    const mine = players?.[userId] ?? {}
    return {
      players: { ...players, [userId]: { ...mine, ...change(mine) } },
    }
  })

const isOnLapOf = (household: Doc<'households'>, userId: Id<'users'>) => {
  const petAt = petPlace(household)
  return petAt.at === 'lap' && petAt.userId === userId
}

/** A big dog on the sofa lies on both of you, whoever it came to. */
const isOnBoth = (household: Doc<'households'>, user: Doc<'users'>) =>
  petPlace(household).at === 'lap' &&
  isBig(household.look) &&
  sitsOnSofa(user.spot)

/** Everything the browser may know. Never reads `users`, like players.current. */
export const view = homeView({
  returns: v.object({
    affection: v.union(
      v.null(),
      v.object({ level: v.number(), at: v.number() }),
    ),
    crossUntil: v.union(v.null(), v.number()),
    stroke: v.union(
      v.null(),
      v.object({
        by: v.id('users'),
        feels: feelingValidator,
        at: v.number(),
        wary: v.optional(v.boolean()),
        place: v.optional(placeValidator),
      }),
    ),
    held: v.union(v.null(), heldValidator),
    /** Somebody holds a cream tube out to it. */
    tube: v.union(v.null(), tubeValidator),
    /** When it last had one. */
    treatedAt: v.union(v.null(), v.number()),
    /** When it last had a game with the thread. */
    chasedAt: v.union(v.null(), v.number()),
    /** How well it gives paw, and to whom right now. */
    trick: v.union(v.null(), trickValidator),
    beckon: v.union(v.null(), beckonValidator),
    lapAgainAt: v.union(v.null(), v.number()),
    call: v.union(v.null(), callValidator),
    offUntil: v.union(v.null(), v.number()),
    triedUntil: v.union(v.null(), v.number()),
    calls: callsValidator,
    /** When you last stroked it. */
    strokedAt: v.union(v.null(), v.number()),
  }),
  of: (home, userId) => {
    const mine = home.care?.players?.[userId]
    return {
      affection: home.care?.affection ?? null,
      crossUntil: home.care?.crossUntil ?? null,
      stroke: home.care?.stroke ?? null,
      held: home.care?.held ?? null,
      tube: home.care?.tube ?? null,
      treatedAt: home.care?.treatedAt ?? null,
      chasedAt: home.care?.chasedAt ?? null,
      trick: home.care?.trick ?? null,
      beckon: home.care?.beckon ?? null,
      lapAgainAt: home.care?.lapAgainAt ?? null,
      call: mine?.call ?? null,
      offUntil: mine?.offUntil ?? null,
      triedUntil: mine?.triedUntil ?? null,
      calls: mine?.calls ?? 'hourly',
      strokedAt: mine?.strokedAt ?? null,
    }
  },
})
export const current = homeQuery(view)

/**
 * A hand reaches for the pet, or is still there. The first one says where it
 * is, so that it holds still in the same place on both screens.
 */
export const hold = mutation({
  args: heldSpot,
  returns: v.null(),
  handler: async (ctx, spot) => {
    const { household } = await requireHome(ctx)
    requirePet(household)
    if (petPlace(household).at === 'lap') return null
    const now = Date.now()
    await patchCare(ctx, household, ({ crossUntil, held }) => {
      if ((crossUntil ?? 0) > now) return {}
      const there = held && held.until > now ? held : heldAt(spot)
      return { held: { ...there, until: now + HOLD_MS } }
    })
    return null
  },
})

/** "Pspsps." Says whether it comes, and lets both browsers see it. */
export const beckon = mutation({
  args: {},
  returns: answerValidator,
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    requirePet(household)
    const { spot } = user
    if (spot?.place !== 'flat')
      throw new ConvexError(`${household.petName} cannot hear you from here.`)
    const now = Date.now()
    const { care = {}, favourite } = household
    const { answer, chosen } = answerToCall(
      care,
      {
        userId: user._id,
        onLap: petPlace(household).at === 'lap',
        lastPicked: favourite?.last?.winner,
        now,
      },
      Math.random,
    )
    const comes = answer === 'comes'
    await feelAboutPet(ctx, household._id, user._id, (mood) =>
      comes
        ? soothed(mood, SOOTHES.comes, now)
        : isOnLapOf(household, user._id)
          ? mood
          : annoyedBy(mood, {
              kind: answer === 'cross' ? 'ignored' : 'partner',
              at: now,
            }),
    )
    if (answer === 'partner') {
      // It goes on to them, and does not think about it again.
      await patchCare(ctx, household, ({ beckon }) => ({
        beckon: beckon && { ...beckon, chosen },
      }))
      return answer
    }
    const { x, z, turn } = heldAt(spot)
    await patchCare(ctx, household, () => ({
      beckon: {
        by: user._id,
        at: now,
        x,
        z,
        turn,
        comes,
        ...(chosen && { chosen }),
      },
      ...(comes && { held: undefined }),
    }))
    return answer
  },
})

/** One stroke. Null when it came too soon after the last one to count. */
export const stroke = mutation({
  args: { place: placeValidator },
  returns: v.union(v.null(), feelingValidator),
  handler: async (ctx, { place }) => {
    const { user, household } = await requireHome(ctx)
    requirePet(household)
    const now = Date.now()
    const { care = {} } = household
    if ((care.crossUntil ?? 0) > now) return 'enough'
    const mine = care.players?.[user._id]
    if (now - (mine?.strokedAt ?? 0) < STROKE_EVERY_MS) return null
    const touch = care.touch ?? rollLovedAndHatedPlace(Math.random)
    const { feels, wary, patience, affection } = afterStroke(
      { ...care, touch },
      place,
      now,
    )
    await patchCare(ctx, household, ({ held }) => ({
      touch,
      patience,
      affection,
      stroke: { by: user._id, feels, at: now, place, ...(wary && { wary }) },
      // One that has run out is where it used to be.
      held: held && held.until > now ? { ...held, until: now + HOLD_MS } : held,
      ...(feels === 'enough' && {
        crossUntil: now + LEFT_ALONE_MS,
        held: undefined,
      }),
    }))
    await patchMine(ctx, household, user._id, () => ({ strokedAt: now }))
    if (feels !== 'likes')
      await rememberDeed(ctx, household._id, user._id, DEED_FOR_FEELING[feels])
    // Nobody keeps a lap that keeps on stroking.
    if (feels === 'enough' && petPlace(household).at === 'lap')
      await patchHousehold(ctx, household, { petAt: { at: 'flat' } })
    return feels
  },
})

/** The pet climbs on the lap of the caller, if it feels like it. */
export const climb = mutation({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const now = Date.now()
    const { needs, care, floorBox, species } = household
    const petAt = petPlace(household)
    if (petAt.at === 'lap') {
      if (petAt.userId === user._id) return false
      // The other lap may belong to someone who has closed the game.
      const holder = await ctx.db.get('users', petAt.userId)
      const sits =
        holder?.householdId === household._id &&
        holder.online &&
        doingOf(holder, household, now).state === 'free'
      if (sits) return false
    } else if (petAt.at !== 'flat' || washOf(household, now)) return false
    const content =
      (care?.crossUntil ?? 0) <= now &&
      (care?.lapAgainAt ?? 0) <= now &&
      // Nor away from whoever has just called it.
      (beckonedBy(care?.beckon, now) ?? user._id) === user._id &&
      // Not out of somebody's hands.
      (care?.held?.until ?? 0) <= now &&
      needLevel('food', needs.food, now) > NEED_ALARM_LEVEL &&
      needLevel('fun', needs.fun, now) > NEED_ALARM_LEVEL
    if (!content) return false
    if (floorBox && prefersBox(species, floorBox.since, now)) return false
    // Tonight it picks one of you, which is more than a nap. See favourite.gather.
    if (
      isTimeForSofa(household.favourite) &&
      (await bothOnSofa(ctx, household))
    )
      return false
    await patchHousehold(ctx, household, {
      petAt: { at: 'lap', userId: user._id },
    })
    await patchCare(ctx, household, ({ affection }) => ({
      lapSince: now,
      held: undefined,
      affection: affectionAfter(affection, LAP_JOY, now),
    }))
    await feelAboutPet(ctx, household._id, user._id, (mood) =>
      soothed(mood, SOOTHES.lap, now),
    )
    const stays =
      STAYS_ON_LAP_MS.min +
      Math.random() * (STAYS_ON_LAP_MS.max - STAYS_ON_LAP_MS.min)
    await ctx.scheduler.runAfter(stays, internal.care.hopOff, {
      householdId: household._id,
      lapSince: now,
    })
    return true
  },
})

/** Something at home was too much for the pet, which wants to be alone for a while. */
export async function leaveUpsetPetAlone(
  ctx: MutationCtx,
  household: Doc<'households'>,
) {
  const now = Date.now()
  const { at } = petPlace(household)
  // Out for a walk, in the bath, or about to pick one of you.
  if (
    (at !== 'flat' && at !== 'lap') ||
    washOf(household, now) ||
    (household.favourite?.pickingUntil ?? 0) > now
  )
    return
  if (at === 'lap')
    await patchHousehold(ctx, household, { petAt: { at: 'flat' } })
  await patchCare(ctx, household, () => ({
    crossUntil: now + LEFT_ALONE_MS,
    held: undefined,
  }))
}

/** Takes the pet off a lap. It minds, unless the player was carried off too. */
async function takePetOffLap(
  ctx: MutationCtx,
  household: Doc<'households'>,
  user: Doc<'users'>,
  gotUp: boolean,
) {
  if (!isOnLapOf(household, user._id)) return
  const now = Date.now()
  await patchHousehold(ctx, household, { petAt: { at: 'flat' } })
  const { state } = doingOf(user, household, now)
  if (!gotUp || state === 'jail' || state === 'down' || isGone(state)) return
  await patchCare(ctx, household, ({ affection }) => ({
    crossUntil: now + LEFT_ALONE_MS,
    affection: affectionAfter(affection, LAP_LOST, now),
  }))
  await rememberDeed(ctx, household._id, user._id, 'gotUp')
  await logEvent(
    ctx,
    household._id,
    `${user.name ?? 'Someone'} got up. ${household.petName} was sitting there.`,
    { kind: 'care', by: user._id },
  )
}

export const leaveLap = mutation({
  args: { gotUp: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { gotUp }) => {
    // Not `requireHome`: a shift, a cell and sleep all end it.
    const { user, household } = await requireHousehold(ctx)
    await takePetOffLap(ctx, household, user, gotUp)
    return null
  },
})

/** It has seen enough of this lap, or the lap has closed the game. */
export const hopOff = internalMutation({
  args: { householdId: v.id('households'), lapSince: v.number() },
  returns: v.null(),
  handler: async (ctx, { householdId, lapSince }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household || household.care?.lapSince !== lapSince) return null
    if (petPlace(household).at !== 'lap') return null
    await patchHousehold(ctx, household, { petAt: { at: 'flat' } })
    await patchCare(ctx, household, () => ({
      lapAgainAt: Date.now() + BACK_ON_LAP_AFTER_MS,
    }))
    return null
  },
})

/** Says yes to the boss, and goes. */
export const come = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    const call = household.care?.players?.[user._id]?.call
    if (!call) throw new ConvexError('The boss has hung up.')
    await patchMine(ctx, household, user._id, () => ({ call: undefined }))
    await takePetOffLap(ctx, household, user, true)
    await ctx.runMutation(api.house.startShift, { shiftId: call.shiftId })
    const shift = (await ctx.db.get('users', user._id))?.shift
    // Just before it ends: whoever has left by then has no shift any more.
    if (shift && !call.caught)
      await ctx.scheduler.runAt(shift.endsAt - 1_000, internal.care.came, {
        householdId: household._id,
        userId: user._id,
        endsAt: shift.endsAt,
      })
    return null
  },
})

/** The boss remembers who came when called, and stayed. */
export const came = internalMutation({
  args: {
    householdId: v.id('households'),
    userId: v.id('users'),
    endsAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { householdId, userId, endsAt }) => {
    const user = await ctx.db.get('users', userId)
    if (user?.householdId !== householdId || user.shift?.endsAt !== endsAt)
      return null
    await patchMine(ctx, { _id: householdId }, userId, ({ trust }) => ({
      trust: trustAfter(trust, TRUST.came),
    }))
    return null
  },
})

/** Tells the boss why not. Returns whether it worked, and what it did to the wallet. */
export const excuse = mutation({
  args: { excuse: excuseValidator },
  returns: v.object({ believed: v.boolean(), money: v.number() }),
  handler: async (ctx, args) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    const mine = household.care?.players?.[user._id] ?? {}
    const { call } = mine
    const onLap = isOnLapOf(household, user._id) || isOnBoth(household, user)
    if (call?.caught) throw new ConvexError('The boss has heard enough.')
    if (!call) {
      if (!onLap) throw new ConvexError('There is nobody on your lap.')
      if ((mine.offUntil ?? 0) > now)
        throw new ConvexError('You are off already.')
      if ((mine.triedUntil ?? 0) > now)
        throw new ConvexError('The boss has heard enough for now.')
      const players = await usersIn(ctx, household._id)
      if (players.length < MAX_PLAYERS)
        throw new ConvexError('Jobs need two of you. Invite someone.')
    }
    const believed =
      Math.random() <
      chanceBossBelieves({ ...mine, excuse: args.excuse, onLap })
    const lied = args.excuse === 'lap' && !onLap
    const shift = SHIFTS.find(({ id }) => id === call?.shiftId)
    const money = !believed
      ? 0
      : shift
        ? Math.round(shift.pay * SICK_PAY_SHARE)
        : OWN_SICK_PAY
    await patchMine(ctx, household, user._id, ({ trust, excuses }) => ({
      excuses: withExcuse(excuses, args.excuse),
      trust: trustAfter(
        trust,
        believed ? TRUST.believed : lied ? TRUST.lied : TRUST.caught,
      ),
      call:
        call && !believed
          ? { ...call, caught: true, until: now + TIME_TO_COME_AFTER_ALL_MS }
          : undefined,
      ...(believed && {
        offUntil:
          now + (call ? DAY_OFF_AFTER_EXCUSE_MS : DAY_OFF_AFTER_OWN_CALL_MS),
      }),
      ...(!call && !believed && { triedUntil: now + CALL_BOSS_AGAIN_MS }),
    }))
    if (call && !believed)
      await ctx.scheduler.runAfter(
        TIME_TO_COME_AFTER_ALL_MS,
        internal.care.callEnds,
        {
          householdId: household._id,
          userId: user._id,
          until: now + TIME_TO_COME_AFTER_ALL_MS,
        },
      )
    if (!believed) return { believed, money }
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + money,
    }))
    await logEvent(
      ctx,
      household._id,
      args.excuse !== 'lap'
        ? `${name} called in sick. The boss believed it.`
        : onLap
          ? `${name} could not go to work. ${household.petName} was on their lap.`
          : `${name} told the boss that ${household.petName} was on their lap. It was not.`,
      { kind: 'sick', by: user._id, money },
    )
    return { believed, money }
  },
})

/** Ends a call without going. After an excuse that failed, that costs a little. */
async function endCall(
  ctx: MutationCtx,
  household: Doc<'households'>,
  userId: Id<'users'>,
  name: string,
  hungUp: boolean,
) {
  const call = household.care?.players?.[userId]?.call
  if (!call) return
  const fine = call.caught ? Math.min(FINE, household.wallet) : 0
  await patchMine(ctx, household, userId, ({ trust }) => ({
    call: undefined,
    trust: call.caught ? trust : trustAfter(trust, TRUST.missed),
  }))
  if (fine)
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet - fine,
    }))
  await logEvent(
    ctx,
    household._id,
    call.caught
      ? `The boss did not believe a word ${name} said.`
      : hungUp
        ? `${name} hung up on the boss.`
        : `The boss called ${name}. Nobody was in.`,
    { kind: 'sick', by: userId, ...(fine && { money: -fine }) },
  )
}

export const hangUp = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHousehold(ctx)
    await endCall(ctx, household, user._id, name, true)
    return null
  },
})

/** Sets how often the boss may call you. "Never" also ends the call you are in. */
export const setCalls = mutation({
  args: { calls: callsValidator },
  returns: v.null(),
  handler: async (ctx, { calls }) => {
    const { user, household } = await requireHousehold(ctx)
    await patchMine(ctx, household, user._id, ({ call }) => ({
      calls,
      // One that has turned sour still wants its answer.
      call: calls === 'never' && !call?.caught ? undefined : call,
    }))
    return null
  },
})

export const callEnds = internalMutation({
  args: {
    householdId: v.id('households'),
    userId: v.id('users'),
    until: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { householdId, userId, until }) => {
    const household = await ctx.db.get('households', householdId)
    // Answered in time, or moved out.
    if (household?.care?.players?.[userId]?.call?.until !== until) return null
    const user = await ctx.db.get('users', userId)
    await endCall(ctx, household, userId, user?.name ?? 'someone', false)
    return null
  },
})

export const hooks: Hooks<'care'> = {
  /** The boss is short of people. */
  event: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    if (!household) return false
    const now = Date.now()
    const mine = household.care?.players?.[userId]
    // Not even the boss gets between you and the sofa.
    if (mine?.call || isTimeForSofa(household.favourite)) return false
    if (!bossMayCall(mine ?? {}, now)) return false
    const players = await usersIn(ctx, householdId)
    if (players.length < MAX_PLAYERS) return false
    const until = now + RING_MS
    // Only for work that has not ended for the day by the time you say yes.
    const short = (['flyers', 'cafe'] as const).filter(
      (id) =>
        !jobClosed(id, now) &&
        !jobClosed(id, until + TIME_TO_COME_AFTER_ALL_MS),
    )
    if (short.length === 0) return false
    const shiftId = short[Math.random() < 0.6 ? 0 : short.length - 1]
    await patchMine(ctx, household, userId, () => ({
      call: { shiftId, until },
      calledAt: now,
    }))
    await ctx.scheduler.runAt(until, internal.care.callEnds, {
      householdId,
      userId,
      until,
    })
    return true
  },
  movingOut: async (
    ctx,
    { userId, householdId },
  ): Promise<Infer<typeof keeps> | undefined> => {
    const household = await ctx.db.get('households', householdId)
    if (!household?.care) return undefined
    const mine = household.care.players?.[userId]
    await patchCare(ctx, household, ({ players, trick }) => {
      const { [userId]: _gone, ...rest } = players ?? {}
      return { players: rest, trick: trick && trickWithout(trick, userId) }
    })
    if (!mine) return undefined
    const { calls, trust, excuses, offUntil, triedUntil } = mine
    return { calls, trust, excuses, offUntil, triedUntil }
  },
  movedIn: async (ctx, { userId, householdId }, kept) => {
    if (kept) await patchMine(ctx, { _id: householdId }, userId, () => kept)
  },
}
