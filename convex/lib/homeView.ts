import type { Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import type { WholeHousehold } from './household'
import { shiftEndsIn } from './users'
import { visitsOf } from './visiting'

export type Home = WholeHousehold & {
  shiftEnds: Record<Id<'users'>, number>
  visitsOut: Awaited<ReturnType<typeof visitsOf>>
}

export type HomeView<View> = (home: Home, userId: Id<'users'>) => View

export const homeView = <View>(view: HomeView<View>) => view

export async function openHome(
  ctx: QueryCtx,
  home: WholeHousehold,
  userId: Id<'users'>,
): Promise<Home | null> {
  const { residents } = home
  if (!residents.includes(userId)) return null
  const [shiftEnds, visitsOut] = await Promise.all([
    shiftEndsIn(ctx, residents),
    visitsOf(ctx, residents),
  ])
  return { ...home, shiftEnds, visitsOut }
}
