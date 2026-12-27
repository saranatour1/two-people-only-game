import type { Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { getHousehold, getParts, isPart } from './household'
import type { HomePart, WholeHousehold } from './household'
import { shiftEndsIn } from './users'
import { visitsOf } from './visiting'

export type Home = WholeHousehold & {
  shiftEnds: Record<Id<'users'>, number>
  visitsOut: Awaited<ReturnType<typeof visitsOf>>
}
type Seen = HomePart | '_creationTime' | 'shiftEnds' | 'visitsOut'

export type HomeView<Part extends Seen, View> = {
  parts: ReadonlyArray<Part>
  see: (home: Pick<Home, Part>, userId: Id<'users'>) => View
}
type Views = Record<string, HomeView<any, unknown>>
type SeenIn<Group extends Views> = {
  [Name in keyof Group]: ReturnType<Group[Name]['see']>
}

export const homeView = <Part extends Seen, View>(
  parts: ReadonlyArray<Part>,
  see: HomeView<Part, View>['see'],
): HomeView<Part, View> => ({ parts, see })

export const viewsIn = <Group extends Views>(
  views: Group,
  home: Partial<Home>,
  userId: Id<'users'>,
) =>
  Object.fromEntries(
    Object.entries(views).map(([name, { see }]) => [name, see(home, userId)]),
  ) as SeenIn<Group>

export async function lookAt<Group extends Views>(
  ctx: QueryCtx,
  views: Group,
  householdId: Id<'households'>,
  userId: Id<'users'>,
): Promise<SeenIn<Group>> {
  const parts = new Set<Seen>(
    Object.values(views).flatMap((view) => view.parts),
  )
  const [home, household] = await Promise.all([
    getParts(ctx, householdId, ...[...parts].filter(isPart)),
    parts.has('_creationTime') ? getHousehold(ctx, householdId) : null,
  ])
  const [shiftEnds, visitsOut] = await Promise.all([
    parts.has('shiftEnds') ? shiftEndsIn(ctx, home.residents) : undefined,
    parts.has('visitsOut') ? visitsOf(ctx, home.residents) : undefined,
  ])
  const _creationTime = household?._creationTime
  return viewsIn(
    views,
    Object.assign(home, { _creationTime, shiftEnds, visitsOut }),
    userId,
  )
}

export async function openWholeHome(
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
