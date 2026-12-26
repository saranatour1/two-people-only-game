import { v } from 'convex/values'
import { jobValidator, wayValidator } from '../settle.ts'
import type { Result, Round, Settle } from '../settle.ts'
import { inOrder } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

const user = { userId: v.id('users') }
const game = { chore: jobValidator, way: wayValidator, happenedAt: v.number() }

const roundRow = ({ id, job, way, by, at }: Round | Result) => ({
  userId: by,
  code: id,
  chore: job,
  way,
  happenedAt: at,
})
const pickRows = (played: Round | Result | undefined, isOver: boolean) =>
  ofUsers(played?.picks, (pick) => ({ pick, isOver }))

export const settle = definePart<Settle>()({
  kinds: {
    round: {
      ...user,
      code: v.string(),
      ...game,
      isOver: v.boolean(),
      isAgain: v.optional(v.boolean()),
      landed: v.optional(v.string()),
      loserUserId: v.optional(v.id('users')),
    },
    pick: { ...user, pick: v.string(), isOver: v.boolean() },
    debt: { ...user, ...game, position: v.number() },
  },
  toRows: ({ round, last, owes = [] }) => ({
    round: [
      ...(round
        ? [{ ...roundRow(round), isOver: false, isAgain: round.again }]
        : []),
      ...(last
        ? [
            {
              ...roundRow(last),
              isOver: true,
              landed: last.landed,
              loserUserId: last.loser,
            },
          ]
        : []),
    ],
    pick: [...pickRows(round, false), ...pickRows(last, true)],
    debt: owes.map(({ job, way, who, at }, position) => ({
      userId: who,
      chore: job,
      way,
      happenedAt: at,
      position,
    })),
  }),
  fromRows: ({ round: choreRound, pick: chorePick, debt: choreDebt }) => {
    const round = choreRound.find(({ isOver }) => !isOver)
    const last = choreRound.find(({ isOver }) => isOver)
    const playedIn = (row: (typeof choreRound)[number]) => ({
      id: row.code,
      job: row.chore,
      way: row.way,
      by: row.userId,
      at: row.happenedAt,
      picks: byUser(
        chorePick.filter(({ isOver }) => isOver === row.isOver),
        ({ pick }) => pick,
      ),
    })
    return {
      round: round && { ...playedIn(round), again: round.isAgain },
      last: last && {
        ...playedIn(last),
        landed: last.landed,
        loser: last.loserUserId,
      },
      owes: inOrder(choreDebt).map(({ userId, chore, way, happenedAt }) => ({
        job: chore,
        way,
        who: userId,
        at: happenedAt,
      })),
    }
  },
})
