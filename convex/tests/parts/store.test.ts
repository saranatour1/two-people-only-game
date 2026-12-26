import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Bath } from '../../lib/bath.ts'
import { noteChangesOf, takeChanges } from '../../lib/changes.ts'
import {
  fillOldResidents,
  getHousehold,
  getWholeHousehold,
  patchHousehold,
  readNamed,
  residentsIn,
} from '../../lib/household.ts'
import {
  changesBetween,
  fromRows,
  isSameValue,
  moveParts,
  toRows,
  withParts,
} from '../../lib/parts/store.ts'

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
    residents: [
      { _id: 'r1', householdId: 'h', userId: ben },
      { _id: 'r2', householdId: 'other', userId: 'carl' },
      { _id: 'r3', householdId: 'h', userId: anna },
    ],
    users: [
      { _id: ben, _creationTime: 2 },
      { _id: anna, _creationTime: 1 },
      { _id: 'carl', _creationTime: 0 },
    ],
    rooms: [{ _id: 'room', householdId: 'h', players: [ben] }],
    levels: [],
    items: [],
    notes: [],
    coordinates: [],
  }
  const written: Array<string> = []
  const got: Array<string> = []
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
    get: async (table: string, id: string) => {
      got.push(table)
      return tables[table][at(table, id)]
    },
    query: (table: string) => ({
      withIndex: (_: string, range: (q: unknown) => unknown) => {
        const conditions: Array<Condition> = []
        range(compare(conditions))
        const found = () =>
          tables[table].filter((row) => conditions.every((is) => is(row)))
        return {
          collect: async () => found(),
          take: async (most: number) => found().slice(0, most),
          unique: async () => found().at(0) ?? null,
        }
      },
    }),
    insert: async (table: string, row: Row) => {
      written.push(`insert ${row.kind ?? row.name}`)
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
      written.push(`replace ${row.kind ?? row.name}`)
      tables[table][at(table, id)] = { ...row, _id: id, _creationTime: 1 }
    },
    delete: async (table: string, id: string) => {
      written.push(`delete ${table}`)
      tables[table].splice(at(table, id), 1)
    },
  }
  const whole = withParts(db as never).db as typeof db
  const ctx = { db: whole } as never
  const homes = {
    get: async (): Promise<Row> =>
      (await getHousehold(ctx, 'h' as never, 'bath', 'walkies'))!,
    patch: async (change: Row) =>
      await patchHousehold(ctx, { _id: 'h' as never }, change),
    replace: async (value: Row) =>
      await whole.replace('households', 'h', value),
    delete: async () => await whole.delete('households', 'h'),
  }
  return { db, tables, written, got, homes }
}

const fakeAgain = (db: unknown) => ({
  get: async (): Promise<Row> =>
    (await getHousehold(
      { db: withParts(db as never).db } as never,
      'h' as never,
      'bath',
    ))!,
})

test('a bath is the same after it went into rows and back', () => {
  const rows = toRows('bath', bath)
  assert.ok(isSameValue(bath, fromRows('bath', rows as never)))
  for (const row of rows)
    for (const value of Object.values(row))
      assert.notEqual(typeof value, 'object', row.kind)
  assert.deepEqual(toRows('bath', {}), [])
  assert.deepEqual(toRows('bath', undefined), [])
})

test('notices when something would get lost', () => {
  assert.ok(!isSameValue({ now: wash }, { now: { ...wash, wet: 41 } }))
  assert.ok(!isSameValue({ cleanAt: 1 }, {}))
  assert.ok(isSameValue({ hands: {}, bumped: [] }, undefined))
  assert.ok(isSameValue({ now: { since: 1 } }, {}, ['since']))
})

test('writes only the rows that are different', () => {
  const before = toRows('bath', bath).map((row, at) => ({
    ...row,
    _id: `${row.kind}${at}`,
  }))
  const after = toRows('bath', {
    ...bath,
    now: { ...wash, wet: 54 },
    panic: undefined,
    bumped: [ben, anna],
  })
  const { added, replaced, removed } = changesBetween(before as never, after)
  assert.deepEqual(added, [{ kind: 'bath.bump', userId: anna }])
  assert.deepEqual(
    replaced.map(([, row]) => [row.kind, row.wet]),
    [['bath.wash', 54]],
  )
  assert.deepEqual(removed, ['bath.panic1'])
})

test('a new home keeps its bath in rows and not in the home', async () => {
  const { homes, tables, written } = fake({ _id: 'h', wallet: 5 })
  assert.equal((await homes.get()).bath, undefined)
  await homes.patch({ bath: { cleanAt: 1 } })
  assert.deepEqual(written, ['insert bath.coat.cleanAt'])
  assert.deepEqual(tables.households, [{ _id: 'h', wallet: 5 }])
  assert.equal((await homes.get()).bath.cleanAt, 1)
  await homes.patch({ wallet: 4, bath: { cleanAt: 2 } })
  assert.deepEqual(written.slice(1), [
    'replace bath.coat.cleanAt',
    'patch households',
  ])
})

test('an old home is read as it was until it is moved', async () => {
  const { db, homes, tables } = fake({ _id: 'h', bath })
  assert.equal((await homes.get()).bath, bath)
  await moveParts({ db } as never, tables.households[0] as never)
  const [home] = tables.households
  assert.deepEqual([home.bath, home.movedParts], [bath, ['bath']])
  assert.ok(isSameValue((await homes.get()).bath, bath))
  await homes.patch({ bath: undefined })
  assert.equal((await homes.get()).bath, undefined)
  assert.deepEqual(home.bath, bath)
})

test('changing an old home moves what was changed', async () => {
  const { homes, tables } = fake({ _id: 'h', bath })
  await homes.patch({ bath: { ...bath, cleanAt: 8 } })
  assert.deepEqual(tables.households[0].movedParts, ['bath'])
  assert.equal((await homes.get()).bath.cleanAt, 8)
})

test('refuses to move a home that would come out different', async () => {
  const { db } = fake({ _id: 'h' })
  const strange = { _id: 'h', bath: { ...bath, bubbles: 3 } }
  await assert.rejects(moveParts({ db } as never, strange as never), /bath/)
})

test('a home that goes takes its rows along', async () => {
  const { homes, tables } = fake({ _id: 'h' })
  await homes.patch({ bath })
  await homes.delete()
  assert.deepEqual(
    tables.activities.map(({ kind }) => kind),
    ['online', 'bedtime'],
  )
})

test('a home that is replaced keeps nothing old', async () => {
  const { homes, tables } = fake({ _id: 'h', bath, wallet: 5 })
  await homes.patch({ bath: { cleanAt: 1 } })
  assert.deepEqual(tables.households[0].bath, bath)
  const { _id, ...whole } = await homes.get()
  await homes.replace(whole)
  const [home] = tables.households
  assert.deepEqual(
    [home.bath, home.movedParts, home.wallet],
    [undefined, undefined, 5],
  )
  assert.equal((await homes.get()).bath.cleanAt, 1)
})

test('a part that nobody asked for says so instead of looking empty', async () => {
  const { db } = fake({ _id: 'h', bath, wallet: 5 })
  const ctx = { db: withParts(db as never).db } as never
  const home = (await getHousehold(ctx, 'h' as never))!
  assert.equal(home.wallet, 5)
  assert.throws(() => (home as { bath?: Bath }).bath, /bath/)
  assert.deepEqual({ ...home }, { _id: 'h', wallet: 5 })
  const whole = (await getWholeHousehold(ctx, 'h' as never))!
  assert.deepEqual(whole.bath, bath)
})

test('notes a first change, when there was nothing before', async () => {
  const { db } = fake({ _id: 'h', wallet: 5 })
  const ctx = { db: withParts(db as never).db } as never
  noteChangesOf(ctx)
  await patchHousehold(ctx, { _id: 'h' as never }, {
    wallet: 6,
    lastReaction: { kind: 'box' },
  } as never)
  assert.deepEqual(takeChanges(ctx), [
    ['h', { wallet: 5, lastReaction: undefined }],
  ])
})

test('things in a list keep their place without a number for it', async () => {
  const { homes, tables } = fake({ _id: 'h', _creationTime: 0 })
  const pile = (at: number) => ({ at, x: at, z: -at, turn: 0 })
  const lists = [
    [1, 2, 3],
    [2, 3],
    [2, 3, 4, 5],
    [4, 5],
    [5, 6],
  ]
  for (const list of lists) {
    const walkies = { piles: list.map(pile) }
    await homes.patch({ walkies })
    assert.deepEqual((await homes.get()).walkies.piles, walkies.piles)
  }
  assert.ok(tables.coordinates.every((row) => !('position' in row)))
})

test('residents come from their table, the oldest player first', async () => {
  const { db, tables } = fake({ _id: 'h', residents: ['long gone'] })
  const ctx = { db: withParts(db as never).db } as never
  const h = 'h' as never
  const inHome = async () =>
    (await getHousehold(ctx, h, 'residents'))!.residents
  assert.deepEqual(await inHome(), [anna, ben])
  assert.deepEqual((await getWholeHousehold(ctx, h))!.residents, [anna, ben])
  assert.deepEqual((await readNamed(ctx, h, ['residents']))!.residents, [
    anna,
    ben,
  ])
  tables.residents.splice(0, 1)
  assert.deepEqual(await inHome(), [anna])
  tables.residents.push({ _id: 'r4', householdId: 'h', userId: 'carl' })
  assert.deepEqual(await inHome(), ['carl', anna])
})

test('a home does not read its residents, nor the old list, unasked', async () => {
  const { db, got } = fake({ _id: 'h', residents: [anna] })
  const ctx = { db: withParts(db as never).db } as never
  const home = (await getHousehold(ctx, 'h' as never))!
  assert.throws(
    () => (home as { residents?: Array<User> }).residents,
    /residents/,
  )
  assert.deepEqual({ ...home }, { _id: 'h' })
  await residentsIn(ctx, 'h' as never)
  assert.deepEqual(got, ['households'])
})

test('reads the home itself once, however many parts are asked for', async () => {
  const { db, got } = fake({ _id: 'h', bath })
  const ctx = { db: withParts(db as never).db } as never
  await getHousehold(ctx, 'h' as never, 'bath', 'kitchen', 'needs', 'petAt')
  assert.deepEqual(got, ['households'])
})

test('the old lists can be filled again for the code before', async () => {
  const { db, tables } = fake({ _id: 'h', residents: [ben] })
  await fillOldResidents({ db } as never, 'h' as never)
  assert.deepEqual(tables.households[0].residents, [anna, ben])
  assert.deepEqual(tables.rooms[0].players, [anna, ben])
})
