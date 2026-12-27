import { ConvexError, v } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { requireHome, requireHousehold } from '../lib/access'
import { withSpot } from '../lib/coordinates'
import { canDrive } from '../lib/drinks'
import type { Hooks } from '../lib/features'
import { mutation } from '../lib/functions'
import { homeView } from '../lib/homeView'
import { logEvent } from '../lib/house'
import { getHousehold, patchHousehold } from '../lib/household'
import type { Household } from '../lib/household'
import * as rules from '../lib/racing'
import { residentsOf } from '../lib/residents'

async function save(
  ctx: MutationCtx,
  household: Household<'racing'>,
  change: (state: rules.State) => rules.State,
): Promise<rules.State> {
  const before = household.racing ?? rules.NOTHING
  const residents = await residentsOf(ctx, household._id)
  const find = (id: Id<'users'>) => residents.find(({ _id }) => _id === id)
  const after = rules.conclude(
    change(before),
    (id) => {
      const one = find(id)
      return one !== undefined && rules.isRacer(one)
    },
    Date.now(),
  )
  await patchHousehold(ctx, household, { racing: after })
  const line = rules.diaryLine(
    before,
    after,
    (id) => find(id)?.name ?? 'Someone',
  )
  if (line)
    await logEvent(ctx, household._id, line.text, {
      kind: 'racing',
      by: line.by,
    })
  return after
}

export const hooks: Hooks<'racing'> = {
  movingOut: async (ctx, { userId, householdId }) => {
    const household = await getHousehold(ctx, householdId, 'racing')
    if (household?.racing)
      await patchHousehold(ctx, household, {
        racing: rules.without(household.racing, userId),
      })
    return undefined
  },
}

const ready = mutation({
  args: { alone: v.boolean() },
  handler: async (ctx, { alone }) => {
    const { user, household } = await requireHome(ctx, 'drinks', 'racing')
    if (!rules.isAtWheel(user) || !user.spot || !rules.isAtLine(user.spot))
      throw new ConvexError('Get into a race car at the start first.')
    const now = Date.now()
    if (!canDrive(household.drinks?.players?.[user._id], now))
      throw new ConvexError('You have been drinking. Race when you are sober.')
    const state = await save(ctx, household, (state) => state)
    const partner = (await residentsOf(ctx, household._id)).find(
      ({ _id }) => _id !== user._id,
    )
    if (rules.isRunning(state, now)) {
      if (Object.hasOwn(state.rounds, user._id)) return null
      throw new ConvexError(
        `${partner?.name ?? 'Your partner'} is driving. Wait for the end of the race.`,
      )
    }
    if (!alone && !partner)
      throw new ConvexError('Nobody is here to race against.')
    const waits = partner && rules.isRacer(await withSpot(ctx, partner))
    await patchHousehold(ctx, household, {
      racing: rules.ready(
        waits || !partner ? state : rules.giveUp(state, partner._id),
        user._id,
        alone ? null : partner!._id,
        now,
      ),
    })
    return null
  },
})

const finish = mutation({
  args: { timeMs: v.number() },
  handler: async (ctx, { timeMs }) => {
    const { user, household } = await requireHousehold(ctx, 'racing')
    if (!user.spot || !rules.isAtLine(user.spot)) return null
    await save(
      ctx,
      household,
      (state) => rules.finish(state, user._id, timeMs, Date.now()) ?? state,
    )
    return null
  },
})

const leave = mutation({
  args: {},
  handler: async (ctx) => {
    const { user, household } = await requireHousehold(ctx, 'racing')
    if (!household.racing) return null
    await save(ctx, household, (state) => rules.giveUp(state, user._id))
    return null
  },
})

export const view = homeView(['racing'], (home) => home.racing ?? rules.NOTHING)

export const racingApi = { ready, finish, leave }
