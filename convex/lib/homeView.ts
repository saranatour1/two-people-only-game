import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { query } from './functions'
import { getHousehold, getWholeHousehold } from './household'
import type { HomePart, Household, WholeHousehold } from './household'

type ViewOf<Read extends HomePart, View> = (
  home: Household<Read | 'residents'>,
  userId: Id<'users'>,
) => View

export const homeView = <Read extends HomePart, View>(
  parts: Array<Read>,
  view: ViewOf<Read, View>,
) =>
  Object.assign(
    (home: Household<Read | 'residents'>, userId: Id<'users'>) =>
      view(home, userId),
    { parts },
  )

export async function homeOf(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<{ home: WholeHousehold; userId: Id<'users'> } | null> {
  const userId = await getAuthUserId(ctx)
  const home = await getWholeHousehold(ctx, householdId)
  return userId && home && isHomeOf(home, userId) ? { home, userId } : null
}

export const isHomeOf = (
  { residents }: Household<'residents'>,
  userId: Id<'users'>,
): boolean => residents.includes(userId)

export const homeQuery = <Read extends HomePart, View>(
  view: ViewOf<Read, View> & { parts: Array<Read> },
) =>
  query({
    args: { householdId: v.id('households') },
    handler: async (ctx, { householdId }) => {
      const userId = await getAuthUserId(ctx)
      const home =
        userId &&
        (await getHousehold<Read | 'residents'>(
          ctx,
          householdId,
          'residents',
          ...view.parts,
        ))
      return home && isHomeOf(home, userId) ? view(home, userId) : null
    },
  })
