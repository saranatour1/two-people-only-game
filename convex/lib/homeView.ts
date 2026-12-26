import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { query } from './functions'
import { getWholeHousehold } from './household'
import type { Household, WholeHousehold } from './household'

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
  return userId && home && isHomeOf(home, userId) ? { home, userId } : null
}

export const isHomeOf = <Any extends Household>(
  home: Any,
  userId: Id<'users'>,
): home is Any & Pick<Home, 'residents'> =>
  home.residents?.includes(userId) ?? false

export const homeQuery = <View>(view: HomeView<View>) =>
  query({
    args: { householdId: v.id('households') },
    handler: async (ctx, { householdId }) => {
      const mine = await homeOf(ctx, householdId)
      return mine && view(mine.home, mine.userId)
    },
  })
