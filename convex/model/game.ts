import { getAuthUserId } from '@convex-dev/auth/server'
import { EVERYTHING, HOBBIES, HOME, MOODS, PANTRY, PET, TOWN } from './home'
import { houseOf } from './households'
import { arrivedIn, freshIn } from '../lib/arrivals'
import { arrivalsIn } from '../lib/arrived'
import { lookAt, openWholeHome, viewsIn } from '../lib/homeView'
import type { QueryCtx } from '../_generated/server'
import { homeIdOf, userOf } from '../lib/users'
import { meOf } from './users'
import { query } from '../lib/functions'
import { getHousehold, getWholeHousehold } from '../lib/household'

async function callerAtHome(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  const householdId = userId && (await homeIdOf(ctx, userId))
  return householdId ? { userId, householdId } : null
}

const seeing = <Group extends Parameters<typeof lookAt>[1]>(views: Group) =>
  query({
    args: {},
    handler: async (ctx) => {
      const caller = await callerAtHome(ctx)
      return (
        caller && (await lookAt(ctx, views, caller.householdId, caller.userId))
      )
    },
  })

const home = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    if (!user) return null
    const { householdId } = user
    const [me, house, views] = await Promise.all([
      meOf(ctx, user),
      householdId &&
        getHousehold(
          ctx,
          householdId,
          'bell',
          'deliveries',
          'floorBox',
          'lastReaction',
          'needs',
          'room',
        ),
      householdId && lookAt(ctx, HOME, householdId, user._id),
    ])
    return {
      me,
      house: house ? await houseOf(ctx, house) : null,
      views: house && views ? views : null,
    }
  },
})

const pantry = query({
  args: {},
  handler: async (ctx) => {
    const caller = await callerAtHome(ctx)
    if (!caller) return null
    const { householdId, userId } = caller
    const [views, arrivals] = await Promise.all([
      lookAt(ctx, PANTRY, householdId, userId),
      arrivalsIn(ctx, householdId),
    ])
    const { pantry: stock, ...rest } = views
    return { house: { ...stock, ...arrivals }, views: rest }
  },
})

const pet = seeing(PET)
const moods = seeing(MOODS)
const town = seeing(TOWN)
const hobbies = seeing(HOBBIES)

const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId && (await userOf(ctx, userId))
    if (!user) return null
    const me = await meOf(ctx, user)
    const house =
      user.householdId && (await getWholeHousehold(ctx, user.householdId))
    const whole = house && (await openWholeHome(ctx, house, user._id))
    if (!whole) return { me, house: null, views: null }
    const { pantry: stock, ...views } = viewsIn(EVERYTHING, whole, user._id)
    const arrivals = { arrived: arrivedIn(whole), fresh: freshIn(whole) }
    return {
      me,
      house: { ...(await houseOf(ctx, whole)), ...stock, ...arrivals },
      views,
    }
  },
})

export const gameApi = {
  home,
  pantry,
  pet,
  moods,
  town,
  hobbies,
  current,
}
