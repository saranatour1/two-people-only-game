import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { requireHome, requireHousehold } from './lib/access'
import { bowlIn, filledAt, isFull, canSaladGoOff } from './lib/bowl'
import { needLevel } from './lib/catalog'
import * as rules from './lib/death'
import { REFUSALS, doingOf } from './lib/doing'
import type { Hooks, Resident } from './lib/features'
import { internalMutation, mutation } from './lib/functions'
import { MAX_HEALTH } from './lib/health'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { petPlace, setPetPlace } from './lib/pet'
import { heal, hurt, layDown, letBothDie, patchPlayer } from './lib/players'
import { residentsOf, usersIn } from './lib/residents'
import { energyLevel } from './lib/sleep'
import { lieDown, rest } from './sleep'
import { addTrash } from './trash'
import { homeQuery, homeView } from './lib/homeView'

type Home = Infer<typeof rules.home>
type Part = NonNullable<Home['players']>[Id<'users'>]

/** Works from what is stored now, so two changes in one mutation both count. */
const patchDeath = (
  ctx: MutationCtx,
  householdId: Id<'households'>,
  change: (death: Home) => Partial<Home>,
) =>
  patchHousehold(ctx, { _id: householdId }, ({ death = {} }) => ({
    death: { ...death, ...change(death) },
  }))

const patchPart = (
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  change: (part: Part) => Part,
) =>
  patchDeath(ctx, householdId, ({ players }) => ({
    players: {
      ...players,
      [userId]: { ...players?.[userId], ...change(players?.[userId] ?? {}) },
    },
  }))

const warn = (ctx: MutationCtx, who: Resident, warning: rules.Warnings) =>
  patchPart(ctx, who, ({ warned }) => ({ warned: { ...warned, ...warning } }))

/** Nothing left in it, whoever it was. Until dying arrives nobody refills it. */
async function emptyBowl(
  ctx: MutationCtx,
  household: Doc<'households'>,
  now: number,
) {
  const fills = canSaladGoOff(household)
  await patchHousehold(ctx, household, ({ kitchen }) => ({
    kitchen: { ...kitchen, bowl: undefined },
  }))
  if (fills)
    await patchDeath(ctx, household._id, () => ({
      saladAt: now + rules.SALAD_EVERY_MS,
    }))
}

/**
 * Lets both players die. Grandma takes the pet, and its needs wait. Whoever
 * calls this has made sure that there was a warning.
 */
async function die(
  ctx: MutationCtx,
  { userId, householdId }: Resident,
  cause: rules.Cause,
): Promise<void> {
  const before = await ctx.db.get('households', householdId)
  await letBothDie(ctx, userId, rules.DEATH_MS)
  const household = await ctx.db.get('households', householdId)
  const until = household?.players?.[userId]?.deadUntil
  if (!household || !until) return
  const now = Date.now()
  const residents = await usersIn(ctx, householdId)
  const { at } = petPlace(household)
  // Nobody can bring grandma a pet that is lost.
  const taken = at !== 'grandma' && at !== 'lost'
  if (taken) await setPetPlace(ctx, householdId, { at: 'grandma' })
  // She may still have it because of a death that is not over yet.
  const unfinished = before?.death?.last
  const petAway =
    taken || (unfinished?.bill === undefined && unfinished?.petAway === true)
  const id = crypto.randomUUID()
  // A need that starts in the future does not fall until then.
  const paused = (
    name: 'food' | 'fun',
    need: { level: number; at: number },
  ) => ({
    level: needLevel(name, need, now),
    at: until,
  })
  await patchHousehold(ctx, household, ({ needs }) => ({
    needs: { food: paused('food', needs.food), fun: paused('fun', needs.fun) },
  }))
  await patchDeath(ctx, householdId, () => ({
    last: {
      id,
      cause,
      by: userId,
      who: residents.map(({ _id }) => _id),
      seen: [],
      at: now,
      until,
      petAway,
    },
  }))
  for (const { _id } of residents) {
    const who = { userId: _id, householdId }
    // Ten minutes in a hospital bed are a good night's sleep.
    await rest(ctx, who, until)
    const wasDead = (before?.players?.[_id]?.deadUntil ?? 0) > now
    await patchPart(ctx, who, ({ deaths }) => ({
      deaths: (deaths ?? 0) + (wasDead ? 0 : 1),
      warned: undefined,
      sinking: undefined,
    }))
  }
  await ctx.scheduler.runAt(until, internal.death.comeBack, {
    householdId,
    id,
  })
  const nameOf = (one: Doc<'users'> | undefined) => one?.name ?? 'Someone'
  const partner = residents.find(({ _id }) => _id !== userId)
  await logEvent(
    ctx,
    householdId,
    rules.obituaryText(
      cause,
      nameOf(residents.find(({ _id }) => _id === userId)),
      partner ? nameOf(partner) : null,
    ),
    { kind: 'death', by: userId },
  )
}

const sinkingOf = (
  household: Doc<'households'> | null,
  userId: Id<'users'>,
): rules.Sinking | undefined => household?.death?.players?.[userId]?.sinking

const sinkingArgs = {
  householdId: v.id('households'),
  userId: v.id('users'),
  id: v.string(),
}

/**
 * Their body gives up, a little at a time: first they feel it, then they lie
 * on the floor, and then it is too late. Until then anyone can call the 112.
 * Whoever calls this has made sure that there was a warning.
 */
async function startSinking(
  ctx: MutationCtx,
  who: Resident,
  cause: Exclude<rules.Cause, 'train'>,
): Promise<void> {
  const household = await ctx.db.get('households', who.householdId)
  if (!household || sinkingOf(household, who.userId)) return
  const sinking = rules.sinkingFrom(cause, crypto.randomUUID(), Date.now())
  await patchPart(ctx, who, () => ({ sinking }))
  await ctx.scheduler.runAt(sinking.downAt, internal.death.collapse, {
    ...who,
    id: sinking.id,
  })
}

/** Their legs give in. */
export const collapse = internalMutation({
  args: sinkingArgs,
  returns: v.null(),
  handler: async (ctx, { id, ...who }) => {
    const household = await ctx.db.get('households', who.householdId)
    const sinking = sinkingOf(household, who.userId)
    if (!household || sinking?.id !== id) return null
    const now = Date.now()
    const residents = await residentsOf(ctx, who.householdId)
    const patient = residents.find(({ _id }) => _id === who.userId)
    const isAsleep = Boolean(household.players?.[who.userId]?.asleepSince)
    const isInBed = isAsleep || patient?.spot?.gesture?.id === 'lie'
    // Bed was the right idea, and just in time.
    if (patient && isInBed && sinking.cause === 'sleepless') {
      await patchPart(ctx, who, () => ({ sinking: undefined }))
      if (!isAsleep) await lieDown(ctx, patient, household)
      return null
    }
    const isWatched = residents.some((one) => {
      const { state } = doingOf(one, household, now)
      return (
        one._id !== who.userId &&
        one.online &&
        (state === 'free' || state === 'work')
      )
    })
    const until = rules.tooLateAt(now, isWatched)
    await layDown(ctx, who)
    await patchPart(ctx, who, () => ({ sinking: { ...sinking, until } }))
    await ctx.scheduler.runAt(until, internal.death.tooLate, { ...who, id })
    await logEvent(
      ctx,
      who.householdId,
      rules.collapseText(sinking.cause, patient?.name ?? 'Someone'),
      { kind: 'collapse', by: who.userId },
    )
    return null
  },
})

/** Nobody called. With nobody there at all, the neighbours do. */
export const tooLate = internalMutation({
  args: sinkingArgs,
  returns: v.null(),
  handler: async (ctx, { id, ...who }) => {
    const household = await ctx.db.get('households', who.householdId)
    const sinking = sinkingOf(household, who.userId)
    if (sinking?.id !== id || sinking.help) return null
    const residents = await usersIn(ctx, who.householdId)
    if (residents.some(({ online }) => online))
      await die(ctx, who, sinking.cause)
    else await admitToHospital(ctx, who, sinking.cause, null)
    return null
  },
})

/** Calls the 112, for yourself while you can still stand or for your partner. */
export const callHelp = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHousehold(ctx)
    const now = Date.now()
    const { state } = doingOf(user, household, now)
    // A phone also works at work.
    if (state !== 'free' && state !== 'work')
      throw new ConvexError(REFUSALS[state])
    const residents = await usersIn(ctx, household._id)
    const ill = residents.filter(({ _id }) => {
      const sinking = sinkingOf(household, _id)
      return sinking && !sinking.help
    })
    const at = now + rules.AMBULANCE_ARRIVES_MS
    for (const { _id } of ill) {
      const who = { userId: _id, householdId: household._id }
      const sinking = sinkingOf(household, _id)!
      await patchPart(ctx, who, () => ({
        sinking: { ...sinking, help: { by: user._id, at } },
      }))
      await ctx.scheduler.runAt(at, internal.death.ambulance, {
        ...who,
        id: sinking.id,
      })
      await logEvent(
        ctx,
        household._id,
        _id === user._id
          ? `${name} called an ambulance, and apologised for the trouble.`
          : `${name} called an ambulance for ${residents.find((one) => one._id === _id)?.name ?? 'someone'}.`,
        { kind: 'ambulance', by: user._id },
      )
    }
    return null
  },
})

/** It is there, and takes them along. */
export const ambulance = internalMutation({
  args: sinkingArgs,
  returns: v.null(),
  handler: async (ctx, { id, ...who }) => {
    const household = await ctx.db.get('households', who.householdId)
    const sinking = sinkingOf(household, who.userId)
    if (sinking?.id !== id || !sinking.help) return null
    await admitToHospital(ctx, who, sinking.cause, sinking.help.by)
    return null
  },
})

/** Into a hospital bed, for one person and only for a few minutes. */
async function admitToHospital(
  ctx: MutationCtx,
  who: Resident,
  cause: rules.Cause,
  savedBy: Id<'users'> | null,
): Promise<void> {
  const now = Date.now()
  const until = now + rules.HOSPITAL_MS
  await layDown(ctx, who)
  await patchPlayer(ctx, who.userId, {
    downAt: undefined,
    hospitalUntil: until,
    health: undefined,
  })
  await rest(ctx, who, until)
  await patchPart(ctx, who, () => ({ sinking: undefined, warned: undefined }))
  const id = crypto.randomUUID()
  await patchDeath(ctx, who.householdId, () => ({
    last: {
      id,
      cause,
      by: who.userId,
      savedBy,
      who: [who.userId],
      seen: [],
      at: now,
      until,
      petAway: false,
    },
  }))
  await ctx.scheduler.runAt(until, internal.death.comeBack, {
    householdId: who.householdId,
    id,
  })
}

/** A cold cloth, some tea, and being told to sit down. */
export const nurse = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const partner = (await residentsOf(ctx, household._id)).find(
      ({ _id }) => _id !== user._id,
    )
    if (!partner) throw new ConvexError('Nobody lives here with you.')
    const theirs = partner.name ?? 'Your partner'
    const now = Date.now()
    const [here, there] = [user.spot, partner.spot]
    if (
      !partner.online ||
      doingOf(partner, household, now).state !== 'free' ||
      here?.place !== there?.place ||
      !here ||
      !there ||
      Math.hypot(here.x - there.x, here.z - there.z) > NURSE_REACH_M
    )
      throw new ConvexError(`${theirs} is too far away.`)
    const health = household.players?.[partner._id]?.health ?? MAX_HEALTH
    const nursedAt = household.death?.players?.[partner._id]?.nursedAt
    if (!rules.canNurse({ health, nursedAt }, now))
      throw new ConvexError(`${theirs} has had enough tea.`)
    await patchPart(
      ctx,
      { userId: partner._id, householdId: household._id },
      () => ({ nursedAt: now }),
    )
    await heal(ctx, partner._id, rules.NURSE_HEALS)
    if (here.place === 'flat') await addTrash(ctx, household._id, 'teabag')
    await logEvent(
      ctx,
      household._id,
      `${name} looked after ${theirs}, who had been fine, apparently.`,
      { kind: 'nursed', by: user._id },
    )
    return null
  },
})
/** Browsers report where you are a moment late. */
const NURSE_REACH_M = 2.5

/**
 * Claws. The first scratch is a warning, whatever it costs. One soon after it
 * takes them to the floor.
 */
export async function scratched(
  ctx: MutationCtx,
  who: Resident,
  claws: { hurts: number; kills: number },
): Promise<'hurt' | 'down'> {
  const household = await ctx.db.get('households', who.householdId)
  const now = Date.now()
  const health = household?.players?.[who.userId]?.health ?? MAX_HEALTH
  const warned = household?.death?.players?.[who.userId]?.warned?.scratch
  if (rules.scratchKills(warned, { ...claws, health }, now, Math.random)) {
    await startSinking(ctx, who, 'scratch')
    return 'down'
  }
  if (!rules.scratchWarned(warned, now)) await warn(ctx, who, { scratch: now })
  await hurt(ctx, who.userId, rules.hurtWithoutKilling(claws.hurts, health))
  return 'hurt'
}

/** The end of being dead or in hospital: the pet comes home, and so does the bill. */
export const comeBack = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await ctx.db.get('households', householdId)
    const last = household?.death?.last
    if (!household || last?.id !== id || last.bill !== undefined) return null
    const residents = (await usersIn(ctx, householdId)).filter(({ _id }) =>
      last.who.includes(_id),
    )
    const now = Date.now()
    // Said here as well, for browsers whose clock is slow.
    for (const { _id } of residents)
      await patchPlayer(ctx, _id, ({ deadUntil }) => ({
        hospitalUntil: undefined,
        // They may have died again since, in another flat.
        ...((deadUntil ?? 0) <= last.until && { deadUntil: undefined }),
      }))
    // Unless someone has fetched it, or left it with her themselves since then.
    if (
      last.petAway &&
      petPlace(household).at === 'grandma' &&
      household.people?.leftAt === undefined
    )
      await setPetPlace(ctx, householdId, { at: 'flat' })
    // Someone who fed it at grandma's has set the alarm already.
    for (const name of ['food', 'fun'] as const)
      if (household.needs[name].at === last.until)
        await scheduleNeedAlarm(ctx, householdId, name, household.needs[name])
    const bill = rules.hospitalBill({
      wallet: household.wallet,
      patients: residents.length,
      billedAt: household.death?.billedAt,
      now,
    })
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet - bill,
    }))
    await patchDeath(ctx, householdId, () => ({
      last: { ...last, bill },
      ...(bill > 0 && { billedAt: now }),
    }))
    if (residents.length === 0) return null
    const names = residents.map(({ name }) => name ?? 'Someone').join(' and ')
    await logEvent(
      ctx,
      householdId,
      `${names} ${last.savedBy === undefined ? 'came back from the dead' : 'came home from the hospital'}.${bill > 0 ? ' The hospital sent a bill.' : ''}`,
      { kind: 'hospital', ...(bill > 0 && { money: -bill }) },
    )
    return null
  },
})

/** Eats grandma's potato salad, however old it is. */
export const eatSalad = mutation({
  args: {},
  returns: v.union(
    v.literal('good'),
    v.literal('bad'),
    v.literal('warned'),
    v.literal('ill'),
  ),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const who = { userId: user._id, householdId: household._id }
    const now = Date.now()
    const saladAt = filledAt(household)
    const stage = bowlIn(household, now)
    if (!isFull(stage)) throw new ConvexError('The bowl is empty.')
    const health = household.players?.[user._id]?.health ?? MAX_HEALTH
    const kills = rules.saladKills(stage, health)
    const warnedAt = household.death?.players?.[user._id]?.warned?.salad
    if (kills && !rules.saladWarned(warnedAt, saladAt, now)) {
      // Pressing again at once does not start the warning over.
      if (warnedAt === undefined || warnedAt < saladAt)
        await warn(ctx, who, { salad: now })
      return 'warned'
    }
    await emptyBowl(ctx, household, now)
    if (kills) {
      await logEvent(
        ctx,
        household._id,
        `${name} ate the potato salad, and it looked back.`,
        { kind: 'salad', by: user._id },
      )
      await startSinking(ctx, who, 'salad')
      return 'ill'
    }
    if (stage === 'fresh') await heal(ctx, user._id, rules.SALAD_HEALS)
    else await hurt(ctx, user._id, rules.SALAD_HURTS)
    await logEvent(
      ctx,
      household._id,
      stage === 'fresh'
        ? `${name} ate all of grandma's potato salad.`
        : `${name} ate grandma's old potato salad and spent a while in the bathroom.`,
      { kind: 'salad', by: user._id },
    )
    return stage === 'fresh' ? 'good' : 'bad'
  },
})

export const binSalad = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const now = Date.now()
    if (!isFull(bowlIn(household, now))) return null
    await emptyBowl(ctx, household, now)
    await addTrash(ctx, household._id, 'leftovers')
    await logEvent(
      ctx,
      household._id,
      `${name} threw away grandma's potato salad. Nobody tell her.`,
      { kind: 'salad', by: user._id },
    )
    return null
  },
})

/** Picks up the coin between the rails. Safe while the light is green. */
export const takeCoin = mutation({
  args: {},
  returns: v.union(v.literal('coin'), v.literal('warned')),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const who = { userId: user._id, householdId: household._id }
    const { spot } = user
    if (spot?.place !== 'town' || !rules.nearCoin(spot))
      throw new ConvexError('Get a bit closer.')
    const now = Date.now()
    if ((household.death?.coinAt ?? 0) > now)
      throw new ConvexError('Someone was faster.')
    if (rules.railwayLight(now).red) {
      const warned = household.death?.players?.[user._id]?.warned?.train
      if (!rules.trainWarned(warned, now)) await warn(ctx, who, { train: now })
      return 'warned'
    }
    await patchDeath(ctx, household._id, () => ({
      coinAt: now + rules.COIN_EVERY_MS,
    }))
    await patchHousehold(ctx, household, ({ wallet }) => ({
      wallet: wallet + rules.COIN_MONEY,
    }))
    await logEvent(
      ctx,
      household._id,
      `${name} picked a coin off the railway line. Worth it.`,
      { kind: 'coin', by: user._id, money: rules.COIN_MONEY },
    )
    return 'coin'
  },
})

/**
 * The train has reached someone on the rails. Their own browser says so, because
 * it draws the train. The first time they get away with it.
 */
export const meetTrain = mutation({
  args: {},
  returns: v.union(v.literal('jumped'), v.literal('dead')),
  handler: async (ctx) => {
    const { user, household } = await requireHome(ctx)
    if (user.spot?.place !== 'town')
      throw new ConvexError('There are no trains here.')
    const who = { userId: user._id, householdId: household._id }
    const now = Date.now()
    const warned = household.death?.players?.[user._id]?.warned?.train
    if (rules.trainKills(warned, now)) {
      await die(ctx, who, 'train')
      return 'dead'
    }
    if (!rules.trainWarned(warned, now)) await warn(ctx, who, { train: now })
    return 'jumped'
  },
})

/** Someone who is back has seen how it happened. */
export const getUp = mutation({
  args: { id: v.string() },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const { user, household } = await requireHousehold(ctx)
    await patchDeath(ctx, household._id, ({ last }) =>
      last?.id === id && !last.seen.includes(user._id)
        ? { last: { ...last, seen: [...last.seen, user._id] } }
        : {},
    )
    return null
  },
})

/** Everything about dying that this player sees. Never reads `users`. */
export const view = homeView({
  returns: v.object({
    last: v.union(v.null(), rules.lastValidator),
    deaths: v.number(),
    warned: v.optional(rules.warningsValidator),
    /** What both of them can see of how the other one is. */
    ill: v.record(
      v.id('users'),
      v.object({
        tired: v.number(),
        sinking: v.optional(rules.sinkingValidator),
        nursedAt: v.optional(v.number()),
      }),
    ),
    saladAt: v.number(),
    coinAt: v.number(),
  }),
  of: (household, userId) => {
    const { last, players, coinAt } = household.death ?? {}
    return {
      last: last ?? null,
      deaths: players?.[userId]?.deaths ?? 0,
      warned: players?.[userId]?.warned,
      ill: Object.fromEntries(
        household.residents.map((id) => {
          const { warned, sinking, nursedAt } = players?.[id] ?? {}
          const energyAt = household.sleep?.players?.[id]?.energy?.at
          const tired = rules.tiredness(warned?.sleepless, energyAt)
          return [id, { tired, sinking, nursedAt }]
        }),
      ),
      saladAt: filledAt(household),
      coinAt: coinAt ?? 0,
    }
  },
})
export const current = homeQuery(view)

export const hooks: Hooks<'death'> = {
  healthGone: async (ctx, who) => await startSinking(ctx, who, 'worn'),
  /** What going without sleep does: two warnings, some minutes apart, then this. */
  event: async (ctx, who) => {
    const { userId, householdId } = who
    const household = await ctx.db.get('households', householdId)
    const energy = household?.sleep?.players?.[userId]?.energy
    if (!household || !energy) return false
    const now = Date.now()
    const { asleepSince, health = MAX_HEALTH } =
      household.players?.[userId] ?? {}
    if (energyLevel(energy, asleepSince, now) > 0) return false
    const { sleepless } = household.death?.players?.[userId]?.warned ?? {}
    const stage = rules.sleeplessStage(sleepless, energy.at)
    if (stage === 'dead') {
      await startSinking(ctx, who, 'sleepless')
      return true
    }
    await warn(ctx, who, { sleepless: { stage, at: now } })
    if (stage === 2) await hurt(ctx, userId, rules.doorHurts(health))
    return true
  },
  /** Leaving and coming back does not heal anyone. */
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await ctx.db.get('households', householdId)
    const deaths = household?.death?.players?.[userId]?.deaths
    await patchDeath(ctx, householdId, ({ players }) => {
      const { [userId]: _, ...others } = players ?? {}
      return { players: others }
    })
    return { health: household?.players?.[userId]?.health, deaths }
  },
  movedIn: async (ctx, who, kept) => {
    if (kept?.health !== undefined)
      await patchPlayer(ctx, who.userId, { health: kept.health })
    if (kept?.deaths) await patchPart(ctx, who, () => ({ deaths: kept.deaths }))
  },
}
