import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { internalMutation, mutation, query } from './_generated/server'
import { requireHome, requireHousehold } from './lib/access'
import { needLevel } from './lib/catalog'
import * as rules from './lib/death'
import type { Hooks, Resident } from './lib/features'
import { MAX_HEALTH } from './lib/health'
import { logEvent, patchHousehold, scheduleNeedAlarm } from './lib/house'
import { petPlace, setPetPlace } from './lib/pet'
import { heal, hurt, letBothDie, patchPlayer } from './lib/players'
import { residentsOf } from './lib/residents'
import { energyLevel } from './lib/sleep'
import { rest } from './sleep'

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

/** Every flat has had a bowl since the day somebody moved in. */
const saladAtOf = ({ death, _creationTime }: Doc<'households'>) =>
  death?.saladAt ?? _creationTime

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
  const residents = await residentsOf(ctx, householdId)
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
    rules.obituary(
      cause,
      nameOf(residents.find(({ _id }) => _id === userId)),
      partner ? nameOf(partner) : null,
    ),
    { kind: 'death', by: userId },
  )
}

/**
 * Claws. The first scratch is a warning, whatever it costs. One soon after it
 * can be the last thing that happens to both of them.
 */
export async function scratched(
  ctx: MutationCtx,
  who: Resident,
  claws: { hurts: number; kills: number },
): Promise<'hurt' | 'dead'> {
  const household = await ctx.db.get('households', who.householdId)
  const now = Date.now()
  const health = household?.players?.[who.userId]?.health ?? MAX_HEALTH
  const warned = household?.death?.players?.[who.userId]?.warned?.scratch
  if (rules.scratchKills(warned, { ...claws, health }, now, Math.random)) {
    await die(ctx, who, 'scratch')
    return 'dead'
  }
  if (!rules.scratchWarned(warned, now)) await warn(ctx, who, { scratch: now })
  await hurt(ctx, who.userId, rules.hurtsAtMost(claws.hurts, health))
  return 'hurt'
}

/** The end of being dead: the pet comes home, and so does the bill. */
export const comeBack = internalMutation({
  args: { householdId: v.id('households'), id: v.string() },
  returns: v.null(),
  handler: async (ctx, { householdId, id }) => {
    const household = await ctx.db.get('households', householdId)
    const last = household?.death?.last
    if (!household || last?.id !== id || last.bill !== undefined) return null
    const residents = (await residentsOf(ctx, householdId)).filter(({ _id }) =>
      last.who.includes(_id),
    )
    const now = Date.now()
    // Said here as well, for browsers whose clock is slow.
    for (const { _id } of residents)
      await patchPlayer(ctx, _id, ({ deadUntil }) =>
        // They may have died again since, in another flat.
        (deadUntil ?? 0) > last.until ? {} : { deadUntil: undefined },
      )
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
      `${names} came back from the dead.${bill > 0 ? ' The hospital sent a bill.' : ''}`,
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
    v.literal('dead'),
  ),
  handler: async (ctx) => {
    const { user, household, name } = await requireHome(ctx)
    const who = { userId: user._id, householdId: household._id }
    const now = Date.now()
    const saladAt = saladAtOf(household)
    const stage = rules.saladStage(saladAt, now)
    if (stage === 'none') throw new ConvexError('The bowl is empty.')
    const health = household.players?.[user._id]?.health ?? MAX_HEALTH
    const kills = rules.saladKills(stage, health)
    const warnedAt = household.death?.players?.[user._id]?.warned?.salad
    if (kills && !rules.saladWarned(warnedAt, saladAt, now)) {
      // Pressing again at once does not start the warning over.
      if (warnedAt === undefined || warnedAt < saladAt)
        await warn(ctx, who, { salad: now })
      return 'warned'
    }
    await patchDeath(ctx, household._id, () => ({
      saladAt: now + rules.SALAD_EVERY_MS,
    }))
    if (kills) {
      await die(ctx, who, 'salad')
      return 'dead'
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
    if (rules.saladStage(saladAtOf(household), now) === 'none') return null
    await patchDeath(ctx, household._id, () => ({
      saladAt: now + rules.SALAD_EVERY_MS,
    }))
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
    if (rules.signal(now).red) {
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
export const current = query({
  args: { householdId: v.id('households') },
  returns: v.union(
    v.null(),
    v.object({
      last: v.union(v.null(), rules.lastValidator),
      deaths: v.number(),
      warned: v.optional(rules.warningsValidator),
      saladAt: v.number(),
      coinAt: v.number(),
    }),
  ),
  handler: async (ctx, { householdId }) => {
    const userId = await getAuthUserId(ctx)
    const household = await ctx.db.get('households', householdId)
    if (!userId || !household?.residents?.includes(userId)) return null
    const { last, players, coinAt } = household.death ?? {}
    return {
      last: last ?? null,
      deaths: players?.[userId]?.deaths ?? 0,
      warned: players?.[userId]?.warned,
      saladAt: saladAtOf(household),
      coinAt: coinAt ?? 0,
    }
  },
})

export const hooks: Hooks<'death'> = {
  healthGone: async (ctx, who) => await die(ctx, who, 'worn'),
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
      await die(ctx, who, 'sleepless')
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
