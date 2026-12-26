import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import type { Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { query } from './functions'
import { getHousehold, getWholeHousehold } from './household'
import type { Household } from './household'
import type { PartName } from './parts/index'

type HomeWith<Read extends PartName> = Household<Read> & {
  residents: Array<Id<'users'>>
}
export type Home = HomeWith<PartName>

type ViewOf<Read extends PartName, View> = (
  home: HomeWith<Read>,
  userId: Id<'users'>,
) => View

export const homeView = <Read extends PartName, View>(
  parts: Array<Read>,
  view: ViewOf<Read, View>,
) =>
  Object.assign(
    (home: HomeWith<Read>, userId: Id<'users'>) => view(home, userId),
    { parts },
  )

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

export const homeQuery = <Read extends PartName, View>(
  view: ViewOf<Read, View> & { parts: Array<Read> },
) =>
  query({
    args: { householdId: v.id('households') },
    handler: async (ctx, { householdId }) => {
      const userId = await getAuthUserId(ctx)
      const home =
        userId && (await getHousehold(ctx, householdId, ...view.parts))
      return home && isHomeOf(home, userId) ? view(home, userId) : null
    },
  })
