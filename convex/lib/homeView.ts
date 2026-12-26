import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { query } from './functions'
import { getWholeHousehold } from './household'
import type { WholeHousehold } from './household'
import { shiftEndsIn } from './users'

export type Home = WholeHousehold & {
  residents: Array<Id<'users'>>
  shiftEnds: Record<Id<'users'>, number>
}

export type HomeView<View> = (home: Home, userId: Id<'users'>) => View

export const homeView = <View>(view: HomeView<View>) => view

export async function homeOf(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<{ home: Home; userId: Id<'users'> } | null> {
  const userId = await getAuthUserId(ctx)
  const home = await getWholeHousehold(ctx, householdId)
  const mine = userId && home && (await openHome(ctx, home, userId))
  return mine ? { home: mine, userId } : null
}

export async function openHome(
  ctx: QueryCtx,
  home: WholeHousehold,
  userId: Id<'users'>,
): Promise<Home | null> {
  const { residents } = home
  if (!residents?.includes(userId)) return null
  return { ...home, residents, shiftEnds: await shiftEndsIn(ctx, residents) }
}

export const homeQuery = <View>(view: HomeView<View>) =>
  query({
    args: { householdId: v.id('households') },
    handler: async (ctx, { householdId }) => {
      const mine = await homeOf(ctx, householdId)
      return mine && view(mine.home, mine.userId)
    },
  })
