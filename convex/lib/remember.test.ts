import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readingEachDocumentOnce } from './remember.ts'

function fake(docs: Record<string, any>) {
  const reads: Array<string> = []
  return {
    reads,
    docs,
    db: {
      get: async (_table: string, id: string) => {
        reads.push(id)
        return structuredClone(docs[id] ?? null)
      },
      patch: async (_table: string, id: string, change: object) => {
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
  const { db } = readingEachDocumentOnce(plain)
  await db.get('households', 'a')
  const players = { me: { health: undefined, asleepSince: 7 } }
  await db.patch('households', 'a', { wallet: 4, bell: undefined, players })
  const after = await db.get('households', 'a')
  assert.deepEqual(after, { wallet: 4, players: { me: { asleepSince: 7 } } })
  assert.deepEqual(Object.keys(after.players.me), ['asleepSince'])
  assert.deepEqual(after, docs.a)
  assert.equal(reads.length, 1)
  // The caller may go on using what it has written.
  players.me.asleepSince = 8
  assert.equal((await db.get('households', 'a')).players.me.asleepSince, 7)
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
