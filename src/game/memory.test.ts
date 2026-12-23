import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Current } from './memory.ts'
import { read, write } from './memory.ts'

const shift = { name: 'Bakery', pay: 40, endsAt: 1_000 }
const current = {
  me: { _id: 'ada', shift },
  house: {
    wallet: 12,
    players: [
      { _id: 'ada', shift },
      { _id: 'bo', shift: null },
    ],
  },
  views: { sleep: null },
} as unknown as Current

test('reads what the same version wrote', () => {
  assert.deepEqual(read('a', write('a', current), 500), {
    ...current,
    house: { ...current.house, players: current.house!.players },
  })
})

test('ignores another version, nothing and nonsense', () => {
  assert.equal(read('b', write('a', current), 500), undefined)
  assert.equal(read('a', null, 500), undefined)
  assert.equal(read('a', '{"build":"a"', 500), undefined)
  assert.equal(read('a', '{"build":"a"}', 500), undefined)
})

test('leaves out shifts that have ended since', () => {
  const later = read('a', write('a', current), 1_000)
  assert.equal(later?.me.shift, null)
  assert.equal(later?.house?.players[0].shift, null)
})

test('writes nothing for somebody without a flat', () => {
  assert.equal(write('a', { ...current, house: null }), null)
})
