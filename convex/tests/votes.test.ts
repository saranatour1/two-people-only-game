import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moveVote, setVote, voteBy } from '../lib/votes.ts'

type Row = Record<string, any>

function forum(posts: Array<Row>, votes: Array<Row> = []) {
  const tables: Record<string, Array<Row>> = { posts, votes }
  const find = (table: string, id: string) =>
    tables[table].find(({ _id }) => _id === id) ?? null
  const db = {
    get: async (table: string, id: string) => find(table, id),
    query: (table: string) => ({
      withIndex: (_: string, range: (q: unknown) => unknown) => {
        const wanted: Array<[string, unknown]> = []
        const q = {
          eq: (field: string, value: unknown) => {
            wanted.push([field, value])
            return q
          },
        }
        range(q)
        const isSame = (one: unknown, other: unknown) =>
          JSON.stringify(one) === JSON.stringify(other)
        return {
          unique: async () => {
            const found = tables[table].filter((row) =>
              wanted.every(([field, value]) => isSame(row[field], value)),
            )
            assert.ok(found.length < 2)
            return found[0] ?? null
          },
        }
      },
    }),
    insert: async (table: string, row: Row) =>
      tables[table].push({ ...row, _id: `new${tables[table].length}` }),
    patch: async (table: string, id: string, change: Row) =>
      Object.assign(find(table, id)!, change),
    delete: async (table: string, id: string) => {
      tables[table] = tables[table].filter(({ _id }) => _id !== id)
    },
  }
  const ctx = { db } as never
  const about = () => find('posts', 'p') as never
  return {
    ctx,
    votes: () => tables.votes,
    posts: () => tables.posts,
    score: () => find('posts', 'p')!.score,
    vote: (who: Row, value: 1 | -1 | 0) =>
      setVote(ctx, about(), who as never, value),
    voteBy: (who: Row) => voteBy(ctx, 'p' as never, who as never),
  }
}

const anna = { userId: 'anna' }
const oldVote = {
  _id: 'old',
  type: 'vote',
  votedOn: 'p',
  author: { kind: 'player', id: 'anna' },
  value: 1,
} as const

test('everybody has one vote, which can change and be taken back', async () => {
  const { vote, voteBy: mine, votes, score } = forum([{ _id: 'p', score: 4 }])
  await vote(anna, 1)
  await vote(anna, 1)
  assert.deepEqual([score(), await mine(anna), votes().length], [5, 1, 1])
  await vote(anna, -1)
  assert.deepEqual([score(), await mine(anna), votes().length], [3, -1, 1])
  await vote({ userId: 'ben' }, -1)
  await vote({ townspersonId: 'uwe' }, 1)
  assert.deepEqual([score(), votes().length], [3, 3])
  await vote(anna, 0)
  await vote(anna, 0)
  assert.deepEqual([score(), await mine(anna), votes().length], [4, 0, 2])
})

test('an old vote moves without counting again', async () => {
  const {
    ctx,
    voteBy: mine,
    votes,
    posts,
    score,
  } = forum([{ _id: 'p', score: 4 }, { ...oldVote }])
  assert.equal(await mine(anna), 1)
  await moveVote(ctx, oldVote as never)
  assert.deepEqual([score(), await mine(anna)], [4, 1])
  assert.deepEqual([votes().length, posts().length], [1, 1])
})

test('an old vote that has not moved yet still counts as the only one', async () => {
  const {
    vote,
    voteBy: mine,
    votes,
    posts,
    score,
  } = forum([{ _id: 'p', score: 4 }, { ...oldVote }])
  await vote(anna, -1)
  assert.deepEqual([score(), await mine(anna)], [2, -1])
  assert.deepEqual([votes().length, posts().length], [1, 1])
})

test('an old vote on something that is gone goes too', async () => {
  const { ctx, votes, posts } = forum([{ ...oldVote }])
  await moveVote(ctx, oldVote as never)
  assert.deepEqual([votes().length, posts().length], [0, 0])
})
