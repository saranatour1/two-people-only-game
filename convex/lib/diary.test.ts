import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  anyLineOf,
  gatheredLine,
  linesOf,
  movedLine,
  toldInTheMorning,
  writerOf,
} from './diary.ts'

type Row = Record<string, any>

const INDEXES: Record<string, Array<string>> = {
  by_userId_and_householdId: ['userId', 'householdId', '_creationTime'],
  by_by: ['by', '_creationTime'],
}

function fake(rows: Array<Row>) {
  let read = 0
  const db = {
    query: () => ({
      withIndex: (index: string, range: (q: unknown) => unknown) => {
        const fields = INDEXES[index]
        let found = rows.toSorted(
          (one, other) => one._creationTime - other._creationTime,
        )
        let known = 0
        const keep = (field: string, fits: (value: any) => boolean) => {
          assert.equal(field, fields[known])
          found = found.filter((row) => fits(row[field]))
          return q
        }
        const q: Row = {
          eq: (field: string, value: unknown) => {
            keep(field, (one) => one === value)
            known++
            return q
          },
          gt: (field: string, value: number) =>
            keep(field, (one) => one > value),
          lte: (field: string, value: number) =>
            keep(field, (one) => one <= value),
        }
        range(q)
        const take = async (most: number) => {
          const taken = found.slice(0, most)
          read += taken.length
          return taken
        }
        return {
          first: async () => (await take(1)).at(0) ?? null,
          order: () => {
            found.reverse()
            return { take }
          },
        }
      },
    }),
  }
  return { ctx: { db } as never, read: () => read }
}

const anna = 'anna' as never
const ben = 'ben' as never
const home = 'home' as never
const at = (_creationTime: number, row: Row) => ({
  _id: `e${_creationTime}`,
  _creationTime,
  householdId: 'home',
  text: 'Something happened.',
  ...row,
})
const times = (rows: ReadonlyArray<Row>) =>
  rows.map(({ _creationTime }) => _creationTime)

test('finds the lines of one person, moved or not, each of them once', async () => {
  const { ctx } = fake([
    at(1, { by: ben }),
    at(2, { by: ben }),
    at(3, { by: ben, userId: ben }),
    at(4, { by: anna, userId: anna }),
    at(5, { userId: ben }),
    at(6, { userId: ben, householdId: 'elsewhere' }),
    at(7, { by: ben, householdId: 'elsewhere' }),
    at(8, {}),
    at(9, { userId: ben }),
  ])
  const who = { userId: ben, householdId: home }
  assert.deepEqual(
    times(await linesOf(ctx, who, { after: 1, until: 8 }, 9)),
    [5, 3, 2],
  )
  assert.deepEqual(times(await linesOf(ctx, who, { after: 0 }, 2)), [9, 5])
})

test('reads no line of anybody else', async () => {
  const { ctx, read } = fake([
    ...Array.from({ length: 50 }, (_, one) => at(one, { userId: anna })),
    at(60, { userId: ben }),
  ])
  await linesOf(ctx, { userId: ben, householdId: home }, { after: -1 }, 20)
  assert.equal(read(), 1)
})

test('finds a line of somebody as long as there is one, moved or not', async () => {
  const find = async (...rows: Array<Row>) =>
    (await anyLineOf(fake(rows).ctx, ben))?._creationTime
  assert.equal(await find(at(1, { userId: anna }), at(2, { by: ben })), 2)
  assert.equal(await find(at(1, { by: ben, userId: ben })), 1)
  assert.equal(await find(at(1, { userId: ben })), 1)
  assert.equal(
    await find(at(1, { userId: anna, by: anna }), at(2, {})),
    undefined,
  )
})

test('moves a line once, keeps the old value, and finds the way back', () => {
  assert.deepEqual(movedLine({ by: ben }), { userId: ben })
  assert.equal(movedLine({ by: ben, userId: ben }), undefined)
  assert.equal(movedLine({}), undefined)
  assert.deepEqual(gatheredLine({ userId: ben }), {
    by: ben,
    userId: undefined,
  })
  assert.equal(gatheredLine({}), undefined)
  assert.equal(writerOf({ by: ben }), ben)
  assert.equal(writerOf({ userId: ben }), ben)
})

test('tells in the morning what others did, and your own sleepwalking', () => {
  const lines = [
    at(9, { userId: ben, kind: 'meal' }),
    at(8, { by: ben, kind: 'order' }),
    at(7, { userId: ben, kind: 'find' }),
    at(6, { kind: 'milestone' }),
    at(5, { userId: anna, kind: 'sleepwalk' }),
    at(4, { userId: anna, kind: 'meal' }),
  ]
  assert.deepEqual(times(toldInTheMorning(lines as never, anna)), [5, 8, 9])
  const many = Array.from({ length: 12 }, (_, one) => at(one, { userId: ben }))
  assert.deepEqual(
    times(toldInTheMorning(many as never, anna)),
    [4, 5, 6, 7, 8, 9, 10, 11],
  )
})
