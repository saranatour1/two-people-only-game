import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import type { Activity } from './activities'

export const SEARCH_LASTS_MS = 90_000
const MOST_SEARCHES = 100

type Search = Activity<'flatmateSearch'>

export const waitingLongest = <
  One extends Pick<Search, 'userId' | 'endsAt' | '_creationTime'>,
>(
  searches: ReadonlyArray<One>,
  {
    userId,
    former,
    now,
  }: { userId: string; former: ReadonlyArray<string>; now: number },
): One | undefined =>
  searches
    .filter(
      (one) =>
        one.userId !== userId &&
        one.endsAt > now &&
        !former.includes(one.userId),
    )
    .sort((one, other) => one._creationTime - other._creationTime)
    .at(0)

const rowsOf = async <Kind extends 'flatmateSearch' | 'formerFlatmate'>(
  ctx: MutationCtx,
  userId: Id<'users'>,
  kind: Kind,
) =>
  (await ctx.db
    .query('activities')
    .withIndex('by_userId_and_kind', (q) =>
      q.eq('userId', userId).eq('kind', kind),
    )
    .collect()) as Array<Activity<Kind>>

const formerFlatmatesOf = async (ctx: MutationCtx, userId: Id<'users'>) =>
  (await rowsOf(ctx, userId, 'formerFlatmate')).map(({ name }) => name)

export async function findFlatmate(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<Id<'users'> | undefined> {
  const now = Date.now()
  const searches = (await ctx.db
    .query('activities')
    .withIndex('by_householdId_and_kind_and_userId', (q) =>
      q.eq('householdId', undefined).eq('kind', 'flatmateSearch'),
    )
    .take(MOST_SEARCHES)) as Array<Search>
  for (const { _id, endsAt } of searches)
    if (endsAt <= now) await ctx.db.delete('activities', _id)
  const former = await formerFlatmatesOf(ctx, userId)
  return waitingLongest(searches, { userId, former, now })?.userId
}

export async function keepSearching(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  const endsAt = Date.now() + SEARCH_LASTS_MS
  const [search] = await rowsOf(ctx, userId, 'flatmateSearch')
  if (search) await ctx.db.patch('activities', search._id, { endsAt })
  else
    await ctx.db.insert('activities', {
      userId,
      kind: 'flatmateSearch',
      endsAt,
    })
}

export async function endSearch(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  for (const { _id } of await rowsOf(ctx, userId, 'flatmateSearch'))
    await ctx.db.delete('activities', _id)
}

export async function keepApart(
  ctx: MutationCtx,
  one: Id<'users'>,
  other: Id<'users'>,
): Promise<void> {
  for (const [userId, name] of [
    [one, other],
    [other, one],
  ]) {
    if ((await formerFlatmatesOf(ctx, userId)).includes(name)) continue
    await ctx.db.insert('activities', { userId, kind: 'formerFlatmate', name })
  }
}

export async function forgetFlatmates(
  ctx: MutationCtx,
  userId: Id<'users'>,
): Promise<void> {
  await endSearch(ctx, userId)
  for (const { _id } of await rowsOf(ctx, userId, 'formerFlatmate'))
    await ctx.db.delete('activities', _id)
}
