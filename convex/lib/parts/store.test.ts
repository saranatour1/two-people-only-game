import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Bath } from '../bath.ts'
import { PARTS } from './index.ts'
import {
  changesBetween,
  fromRows,
  isSameValue,
  moveParts,
  toRows,
  withParts,
} from './store.ts'

type User = NonNullable<Bath['now']>['by']
const anna = 'anna' as User
const ben = 'ben' as User

const wash = {
  by: anna,
  until: 9,
  wet: 40,
  foam: 0,
  fear: { level: 12, at: 3 },
  soaped: false,
  out: true,
  escapes: 1,
}
const bath: Bath = {
  now: wash,
  panic: { at: 3, seed: 7 },
  hands: { [anna]: { tool: 'shower', place: 'back', at: 2 } } as Bath['hands'],
  bumped: [ben],
  minds: 1.2,
  cleanAt: 1,
  damp: { level: 30, at: 2 },
  scratch: { who: ben, at: 4 },
}

type Row = Record<string, any>
type Condition = (row: Row) => boolean

function fake(household: Row) {
  const tables: Record<string, Array<Row>> = {
    households: [household],
    activities: [
      { _id: 'on', householdId: 'h', kind: 'online', userId: anna },
      { _id: 'bed', householdId: 'h', kind: 'bedtime', userId: ben },
    ],
  }
  const written: Array<string> = []
  let last = 0
  const at = (table: string, id: string) =>
    tables[table].findIndex(({ _id }) => _id === id)
  const compare = (conditions: Array<Condition>) => {
    const q: Record<string, (field: string, value: string) => unknown> = {
      eq: (field, value) => compare2((row) => row[field] === value),
      lt: (field, value) => compare2((row) => row[field] < value),
      gt: (field, value) => compare2((row) => row[field] > value),
    }
    const compare2 = (condition: Condition) => {
      conditions.push(condition)
      return q
    }
    return q
  }
  const db = {
    get: async (table: string, id: string) => tables[table][at(table, id)],
    query: (table: string) => ({
      withIndex: (_: string, range: (q: unknown) => unknown) => {
        const conditions: Array<Condition> = []
        range(compare(conditions))
        return {
          collect: async () =>
            tables[table].filter((row) => conditions.every((is) => is(row))),
        }
      },
    }),
    insert: async (table: string, row: Row) => {
      written.push(`insert ${row.kind}`)
      tables[table].push({ ...row, _id: `new${last++}`, _creationTime: last })
    },
    patch: async (table: string, id: string, change: Row) => {
      written.push(`patch ${table}`)
      tables[table][at(table, id)] = {
        ...tables[table][at(table, id)],
        ...change,
      }
    },
    replace: async (table: string, id: string, row: Row) => {
      written.push(`replace ${row.kind}`)
      tables[table][at(table, id)] = { ...row, _id: id, _creationTime: 1 }
    },
    delete: async (table: string, id: string) => {
      written.push(`delete ${table}`)
      tables[table].splice(at(table, id), 1)
    },
  }
  return { db, tables, written, homes: withParts(db as never).db as typeof db }
}

test('a bath is the same after it went into rows and back', () => {
  const rows = toRows(PARTS.bath, bath)
  assert.ok(isSameValue(bath, fromRows(PARTS.bath, rows as never)))
  for (const row of rows)
    for (const value of Object.values(row))
      assert.notEqual(typeof value, 'object', row.kind)
  assert.deepEqual(toRows(PARTS.bath, {}), [])
  assert.deepEqual(toRows(PARTS.bath, undefined), [])
})

test('notices when something would get lost', () => {
  assert.ok(!isSameValue({ now: wash }, { now: { ...wash, wet: 41 } }))
  assert.ok(!isSameValue({ cleanAt: 1 }, {}))
  assert.ok(isSameValue({ hands: {}, bumped: [] }, undefined))
  assert.ok(isSameValue({ now: { since: 1 } }, {}, ['since']))
})

test('writes only the rows that are different', () => {
  const before = toRows(PARTS.bath, bath).map((row, at) => ({
    ...row,
    _id: `${row.kind}${at}`,
  }))
  const after = toRows(PARTS.bath, {
    ...bath,
    now: { ...wash, wet: 54 },
    panic: undefined,
    bumped: [ben, anna],
  })
  const { added, replaced, removed } = changesBetween(before as never, after)
  assert.deepEqual(added, [{ kind: 'bathBump', userId: anna }])
  assert.deepEqual(
    replaced.map(([, row]) => [row.kind, row.wet]),
    [['bath', 54]],
  )
  assert.deepEqual(removed, ['bathPanic1'])
})

test('a new home keeps its bath in rows and not in the home', async () => {
  const { homes, tables, written } = fake({ _id: 'h', wallet: 5 })
  assert.equal((await homes.get('households', 'h')).bath, undefined)
  await homes.patch('households', 'h', { bath: { cleanAt: 1 } })
  assert.deepEqual(written, ['insert petCoat'])
  assert.deepEqual(tables.households, [{ _id: 'h', wallet: 5 }])
  assert.equal((await homes.get('households', 'h')).bath.cleanAt, 1)
  await homes.patch('households', 'h', { wallet: 4, bath: { cleanAt: 2 } })
  assert.deepEqual(written.slice(1), ['replace petCoat', 'patch households'])
})

test('an old home is read as it was until it is moved', async () => {
  const { db, homes, tables } = fake({ _id: 'h', bath })
  assert.equal((await homes.get('households', 'h')).bath, bath)
  await moveParts({ db } as never, tables.households[0] as never)
  const [home] = tables.households
  assert.deepEqual([home.bath, home.movedParts], [bath, ['bath']])
  assert.ok(isSameValue((await homes.get('households', 'h')).bath, bath))
  await homes.patch('households', 'h', { bath: undefined })
  assert.equal((await homes.get('households', 'h')).bath, undefined)
  assert.deepEqual(home.bath, bath)
})

test('changing an old home moves what was changed', async () => {
  const { homes, tables } = fake({ _id: 'h', bath })
  await homes.patch('households', 'h', { bath: { ...bath, cleanAt: 8 } })
  assert.deepEqual(tables.households[0].movedParts, ['bath'])
  assert.equal((await homes.get('households', 'h')).bath.cleanAt, 8)
})

test('refuses to move a home that would come out different', async () => {
  const { db } = fake({ _id: 'h' })
  const strange = { _id: 'h', bath: { ...bath, bubbles: 3 } }
  await assert.rejects(moveParts({ db } as never, strange as never), /bath/)
})

test('a home that goes takes its rows along', async () => {
  const { homes, tables } = fake({ _id: 'h' })
  await homes.patch('households', 'h', { bath })
  await homes.delete('households', 'h')
  assert.deepEqual(
    tables.activities.map(({ kind }) => kind),
    ['online', 'bedtime'],
  )
})

test('a home that is replaced keeps nothing old', async () => {
  const { homes, tables } = fake({ _id: 'h', bath, wallet: 5 })
  await homes.patch('households', 'h', { bath: { cleanAt: 1 } })
  assert.deepEqual(tables.households[0].bath, bath)
  const { _id, ...whole } = await homes.get('households', 'h')
  await homes.replace('households', 'h', whole)
  const [home] = tables.households
  assert.deepEqual(
    [home.bath, home.movedParts, home.wallet],
    [undefined, undefined, 5],
  )
  assert.equal((await homes.get('households', 'h')).bath.cleanAt, 1)
})
