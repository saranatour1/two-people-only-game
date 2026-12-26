import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gettingEachDocumentOnce, readingEachDocumentOnce } from './remember.ts'

function fake(docs: Record<string, any>) {
  const reads: Array<string> = []
  const written: Array<object> = []
  return {
    reads,
    written,
    docs,
    db: {
      get: async (_table: string, id: string) => {
        reads.push(id)
        return structuredClone(docs[id] ?? null)
      },
      query: (_table: string) => {
        const chain = {
          withIndex: () => chain,
          collect: async () => structuredClone(Object.values(docs)),
          async *[Symbol.asyncIterator]() {
            yield* structuredClone(Object.values(docs))
          },
        }
        return chain
      },
      patch: async (_table: string, id: string, change: object) => {
        written.push(change)
        const after = { ...docs[id], ...change }
        docs[id] = JSON.parse(JSON.stringify(after))
      },
      replace: async (_table: string, id: string, doc: object) => {
        docs[id] = structuredClone(doc)
      },
      delete: async (_table: string, id: string) => {
        delete docs[id]
      },
    },
  }
}

test('reads a flat once, and one that is not there as well', async () => {
  const { db: plain, reads } = fake({ a: { wallet: 5 } })
  const { db } = readingEachDocumentOnce(plain)
  assert.deepEqual(await db.get('households', 'a'), { wallet: 5 })
  assert.deepEqual(await db.get('households', 'a'), { wallet: 5 })
  assert.equal(await db.get('users', 'b'), null)
  assert.equal(await db.get('users', 'b'), null)
  assert.deepEqual(reads, ['a', 'b'])
})

test('knows what a patch has changed, as the database keeps it', async () => {
  const {
    db: plain,
    reads,
    docs,
  } = fake({
    a: { wallet: 5, bell: { at: 1 }, players: { me: { health: 3 } } },
  })
  const { db, flush } = readingEachDocumentOnce(plain)
  await db.get('households', 'a')
  const players = { me: { health: undefined, asleepSince: 7 } }
  await db.patch('households', 'a', { wallet: 4, bell: undefined, players })
  const after = await db.get('households', 'a')
  assert.deepEqual(after, { wallet: 4, players: { me: { asleepSince: 7 } } })
  assert.deepEqual(Object.keys(after.players.me), ['asleepSince'])
  assert.equal(reads.length, 1)
  players.me.asleepSince = 8
  assert.equal((await db.get('households', 'a')).players.me.asleepSince, 7)
  await flush()
  assert.deepEqual(docs.a, after)
})

test('does not change what somebody has read before', async () => {
  const { db } = readingEachDocumentOnce(fake({ a: { wallet: 5 } }).db)
  const before = await db.get('households', 'a')
  await db.patch('households', 'a', { wallet: 4 })
  assert.equal(before.wallet, 5)
})

test('reads again after it was replaced, deleted or changed elsewhere', async () => {
  const { db: plain, docs } = fake({ a: { wallet: 5 } })
  const { db, forget } = readingEachDocumentOnce(plain)
  await db.get('households', 'a')
  await db.replace('households', 'a', { wallet: 6 })
  assert.equal((await db.get('households', 'a')).wallet, 6)
  docs.a.wallet = 7
  forget()
  assert.equal((await db.get('households', 'a')).wallet, 7)
  await db.delete('households', 'a')
  assert.equal(await db.get('households', 'a'), null)
})

test('does not keep what was read while something was written', async () => {
  const { db: plain } = fake({ a: { wallet: 5 } })
  const { db } = readingEachDocumentOnce(plain)
  const [, before] = await Promise.all([
    db.get('households', 'a'),
    db.get('households', 'a'),
    db.patch('households', 'a', { wallet: 4 }),
  ])
  assert.ok(before)
  assert.equal((await db.get('households', 'a')).wallet, 4)
})

test('leaves other tables alone', async () => {
  const { db: plain, reads } = fake({ p: { score: 1 } })
  const { db } = readingEachDocumentOnce(plain)
  await db.get('posts', 'p')
  await db.get('posts', 'p')
  assert.equal(reads.length, 2)
})

test('writes a flat once, however often it was changed', async () => {
  const {
    db: plain,
    written,
    docs,
  } = fake({ a: { wallet: 5, bell: { at: 1 } }, b: { health: 3 } })
  const { db, flush } = readingEachDocumentOnce(plain)
  await db.get('households', 'a')
  await db.patch('households', 'a', { wallet: 4, bell: undefined })
  await db.patch('users', 'b', { health: 2 })
  await db.patch('households', 'a', { wallet: 3, boxes: 1 })
  assert.equal(written.length, 0)
  await flush()
  await flush()
  assert.equal(written.length, 2)
  assert.deepEqual(docs, { a: { wallet: 3, boxes: 1 }, b: { health: 2 } })
})

test('writes before a search of the same tables, and not for others', async () => {
  const { db: plain, written } = fake({ a: { wallet: 5 } })
  const { db } = readingEachDocumentOnce(plain)
  await db.patch('households', 'a', { wallet: 4 })
  await db.query('posts').withIndex().collect()
  assert.equal(written.length, 0)
  const found = await db.query('households').withIndex().collect()
  assert.deepEqual(found, [{ wallet: 4 }])
  await db.patch('users', 'a', { wallet: 3 })
  for await (const one of db.query('users').withIndex())
    assert.deepEqual(one, { wallet: 3 })
})

test('a search for people leaves changes of the flat waiting', async () => {
  const { db: plain, written } = fake({ b: { health: 3 } })
  const { db } = readingEachDocumentOnce(plain)
  await db.patch('households', 'a', { wallet: 4 })
  await db.query('users').withIndex().collect()
  assert.equal(written.length, 0)
})

test('does not read somebody again who was found by a search', async () => {
  const { db: plain, reads } = fake({ b: { _id: 'b', health: 3 } })
  const { db } = readingEachDocumentOnce(plain)
  await db.query('users').withIndex().collect()
  await db.patch('users', 'b', { health: 2 })
  assert.deepEqual(await db.get('users', 'b'), { _id: 'b', health: 2 })
  assert.equal(reads.length, 0)
})

test('writes a flat it has not read before it reads it', async () => {
  const { db } = readingEachDocumentOnce(fake({ a: { wallet: 5, b: 1 } }).db)
  await db.patch('households', 'a', { wallet: 4 })
  assert.deepEqual(await db.get('households', 'a'), { wallet: 4, b: 1 })
})

test('keeps collecting while other tables are changed', async () => {
  const { db: plain, written, reads } = fake({ a: { wallet: 5 }, s: {} })
  const { db } = readingEachDocumentOnce(plain)
  await db.get('households', 'a')
  await db.patch('households', 'a', { wallet: 4 })
  await db.replace('shifts', 's', { pay: 1 })
  await db.delete('shifts', 's')
  assert.equal((await db.get('households', 'a')).wallet, 4)
  assert.equal(written.length, 0)
  assert.equal(reads.length, 1)
})

test('says at the end that a write went wrong', async () => {
  const { db: plain } = fake({ a: { wallet: 5 } })
  const refused = async () => {
    throw new Error('refused')
  }
  const { db, flush } = readingEachDocumentOnce({ ...plain, patch: refused })
  await db.patch('households', 'a', { wallet: 'none' })
  await assert.rejects(flush, /refused/)
})

test('a query gets each document once, also at the same time', async () => {
  const { db: plain, reads } = fake({ a: { name: 'Mo' } })
  const db = gettingEachDocumentOnce(plain)
  const [one, other] = await Promise.all([
    db.get('users', 'a'),
    db.get('users', 'a'),
  ])
  assert.deepEqual([one, other], [{ name: 'Mo' }, { name: 'Mo' }])
  assert.equal(await db.get('users', 'b'), null)
  assert.equal(await db.get('users', 'b'), null)
  assert.deepEqual(reads, ['a', 'b'])
})
