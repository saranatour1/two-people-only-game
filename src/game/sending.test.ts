import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LOOK_EVERY_MS, isWorthTelling } from './sending.ts'

const still = { place: 'flat', x: 1, z: 2, turn: 0, carrying: null } as const
const ask = (more: Partial<Parameters<typeof isWorthTelling>[0]>) =>
  isWorthTelling({
    spot: still,
    told: still,
    before: still,
    isSeen: false,
    sinceMs: LOOK_EVERY_MS,
    ...more,
  })

test('says nothing while you stand still, however long', () => {
  assert.equal(ask({ sinceMs: 60_000 }), false)
  assert.equal(ask({ sinceMs: 60_000, isSeen: true }), false)
})

test('tells the first place at once', () => {
  assert.equal(ask({ told: null, before: null }), true)
})

test('tells every step while somebody sees you', () => {
  assert.equal(ask({ spot: { ...still, x: 1.4 }, isSeen: true }), true)
})

test('tells doors, gestures and full hands at once, seen or not', () => {
  assert.equal(ask({ spot: { ...still, place: 'stairs' } }), true)
  assert.equal(ask({ spot: { ...still, carrying: 'box' } }), true)
  const wave = { ...still, gesture: { id: 'wave', count: 1 } }
  assert.equal(ask({ spot: wave }), true)
  assert.equal(ask({ told: wave }), true)
  const again = { ...still, gesture: { id: 'wave', count: 2 } }
  assert.equal(ask({ spot: again, told: wave }), true)
})

/** Walks for ten seconds with a look every 100 ms, then stands still. */
function walk(isSeen: boolean) {
  let told: typeof still | null = null
  let before: typeof still | null = null
  let toldAt = 0
  let count = 0
  let spot: { -readonly [Key in keyof typeof still]: (typeof still)[Key] } = {
    ...still,
  }
  for (let ms = 0; ms <= 12_000; ms += LOOK_EVERY_MS) {
    spot = { ...spot, x: (Math.min(ms, 10_000) / 100) as 1 }
    if (isWorthTelling({ spot, told, before, isSeen, sinceMs: ms - toldAt })) {
      told = spot
      toldAt = ms
      count++
    }
    before = spot
  }
  return { count, told, spot }
}

test('tells an unseen walk once a second, and where it ends', () => {
  const { count, told, spot } = walk(false)
  assert.ok(count <= 12, `${count} times`)
  assert.deepEqual(told, spot)
})

test('takes a seen walk down ten times a second', () => {
  assert.equal(walk(true).count, 101)
})
