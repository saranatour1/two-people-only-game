import type { Doc, Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'

type Entry = Doc<'events'>
type Reader = Pick<QueryCtx, 'db'>

export const writerOf = ({
  userId,
  by,
}: Pick<Entry, 'userId' | 'by'>): Id<'users'> | undefined => userId ?? by

export async function linesOf(
  { db }: Reader,
  {
    userId,
    householdId,
  }: { userId: Id<'users'>; householdId: Id<'households'> },
  { after, until = Number.MAX_VALUE }: { after: number; until?: number },
  most: number,
): Promise<Array<Entry>> {
  const [lines, unmoved] = await Promise.all([
    db
      .query('events')
      .withIndex('by_userId_and_householdId', (q) =>
        q
          .eq('userId', userId)
          .eq('householdId', householdId)
          .gt('_creationTime', after)
          .lte('_creationTime', until),
      )
      .order('desc')
      .take(most),
    db
      .query('events')
      .withIndex('by_by', (q) =>
        q
          .eq('by', userId)
          .gt('_creationTime', after)
          .lte('_creationTime', until),
      )
      .order('desc')
      .take(most),
  ])
  return [
    ...lines,
    ...unmoved.filter(
      (line) => line.userId === undefined && line.householdId === householdId,
    ),
  ]
    .sort((one, other) => other._creationTime - one._creationTime)
    .slice(0, most)
}

export async function anyLineOf(
  { db }: Reader,
  userId: Id<'users'>,
): Promise<Entry | null> {
  const line = await db
    .query('events')
    .withIndex('by_userId_and_householdId', (q) => q.eq('userId', userId))
    .first()
  return (
    line ??
    (await db
      .query('events')
      .withIndex('by_by', (q) => q.eq('by', userId))
      .first())
  )
}

const TOLD_IN_THE_MORNING = 8
const QUIET = ['sleep', 'pile', 'find']

export const toldInTheMorning = (
  lines: ReadonlyArray<Entry>,
  sleeperId: Id<'users'>,
): Array<Entry> =>
  lines
    .filter((line) => {
      const writerId = writerOf(line)
      return (
        writerId &&
        (writerId !== sleeperId || line.kind === 'sleepwalk') &&
        !QUIET.includes(line.kind ?? '')
      )
    })
    .sort((one, other) => one._creationTime - other._creationTime)
    .slice(-TOLD_IN_THE_MORNING)

export const movedLine = ({ userId, by }: Pick<Entry, 'userId' | 'by'>) =>
  by && !userId ? { userId: by } : undefined

export const gatheredLine = ({ userId }: Pick<Entry, 'userId'>) =>
  userId && { by: userId, userId: undefined }
