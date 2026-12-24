import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import type { Infer, Validator } from 'convex/values'
import type { Doc, Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { query } from '../_generated/server'

export type Home = Doc<'households'> & { residents: Array<Id<'users'>> }

export type HomeView<Shape extends Validator<any, 'required', any>> = {
  returns: Shape
  of: (home: Home, userId: Id<'users'>) => Infer<Shape> | null
}

export const homeView = <Shape extends Validator<any, 'required', any>>(
  view: HomeView<Shape>,
) => view

export async function homeOf(
  ctx: QueryCtx,
  householdId: Id<'households'>,
): Promise<{ home: Home; userId: Id<'users'> } | null> {
  const userId = await getAuthUserId(ctx)
  const home = await ctx.db.get('households', householdId)
  return userId && home && isHomeOf(home, userId) ? { home, userId } : null
}

export const isHomeOf = (
  home: Doc<'households'>,
  userId: Id<'users'>,
): home is Home => home.residents?.includes(userId) ?? false

export const homeQuery = <Shape extends Validator<any, 'required', any>>({
  returns,
  of,
}: HomeView<Shape>) =>
  query({
    args: { householdId: v.id('households') },
    returns: v.union(v.null(), returns),
    handler: async (ctx, { householdId }): Promise<Infer<Shape> | null> => {
      const mine = await homeOf(ctx, householdId)
      return mine && of(mine.home, mine.userId)
    },
  })
