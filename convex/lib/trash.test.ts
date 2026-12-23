import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BIN_IDS,
  BINS,
  CHECK_AFTER_MS,
  MAX_FINE,
  MAX_PILE,
  PIECES,
  PIECE_EVERY_MS,
  PIECE_IDS,
  ROW,
  inspected,
  isNear,
  isRight,
  pileAt,
  report,
  sorted,
  takenOut,
  withPiece,
} from './trash.ts'
import type { Trash } from './trash.ts'

const now = 1_800_000_000_000

test('every bin has something to go in it, and every reason names the bin', () => {
  for (const bin of BIN_IDS)
    assert.ok(PIECE_IDS.some((piece) => isRight(piece, bin)))
  for (const { bin, why } of Object.values(PIECES))
    assert.ok(why.includes(BINS[bin].name), why)
})

test('a flat that never sorted anything has a small pile that does not grow', () => {
  const { pile } = pileAt({}, now)
  assert.equal(pile.length, 3)
  assert.deepEqual(pileAt({}, now + 1e9).pile, pile)
})

test('new pieces turn up one by one, all different, up to a full pile', () => {
  const trash: Trash = { pile: [], since: now }
  assert.equal(pileAt(trash, now + PIECE_EVERY_MS - 1).pile.length, 0)
  const two = pileAt(trash, now + 2 * PIECE_EVERY_MS)
  assert.equal(two.pile.length, 2)
  const later = pileAt(trash, now + 50 * PIECE_EVERY_MS)
  assert.equal(later.pile.length, MAX_PILE)
  assert.equal(new Set(later.pile).size, MAX_PILE)
  assert.deepEqual(later.pile.slice(0, 2), two.pile)
})

test('storing the pile in between changes nothing about what comes next', () => {
  const start: Trash = { pile: [], since: now }
  const stored = pileAt(start, now + 1.5 * PIECE_EVERY_MS)
  const end = now + 4 * PIECE_EVERY_MS
  assert.deepEqual(pileAt(stored, end), pileAt(start, end))
})

test('a full pile saves nothing up, and takes nothing more', () => {
  const full = pileAt({ pile: [], since: now }, now + 50 * PIECE_EVERY_MS)
  const at = now + 50 * PIECE_EVERY_MS
  assert.equal(full.since, at)
  assert.equal(withPiece(full, 'tin', at), full)
  assert.equal(withPiece({ pile: [], since: at }, 'tin', at).pile?.length, 1)
})

test('the right bin counts, and a whole row pays once', () => {
  let trash: Trash = { warned: true }
  for (let count = 1; count <= ROW; count++) {
    const done = sorted({ ...trash, pile: ['jar'] }, 'jar', 'glass', now)!
    assert.equal(done.right, true)
    assert.equal(done.paid, count === ROW)
    trash = done.trash
  }
  assert.equal(trash.row, 0)
  assert.equal(trash.warned, undefined)
  assert.equal(sorted({ pile: [] }, 'jar', 'glass', now), null)
})

test('a mistake ends the row, and can be taken back out in time', () => {
  const start: Trash = { pile: ['pizza'], since: now, row: 5 }
  const { trash, right } = sorted(start, 'pizza', 'paper', now)!
  assert.equal(right, false)
  assert.equal(trash.row, 0)
  assert.equal(trash.checkAt, now + CHECK_AFTER_MS)
  const back = takenOut(trash, { piece: 'pizza', bin: 'paper' }, now)!
  assert.deepEqual(back.pile, ['pizza'])
  assert.equal(back.checkAt, undefined)
  assert.equal(takenOut(back, { piece: 'pizza', bin: 'paper' }, now), null)
})

test('a second mistake does not buy more time', () => {
  const start: Trash = { pile: ['pizza', 'mug'], since: now }
  const one = sorted(start, 'pizza', 'paper', now)!.trash
  const two = sorted(one, 'mug', 'glass', now + 1000)!.trash
  assert.equal(two.checkAt, now + CHECK_AFTER_MS)
  const left = takenOut(two, { piece: 'pizza', bin: 'paper' }, now)!
  assert.equal(left.checkAt, now + CHECK_AFTER_MS)
})

test('Herr Brammer gives everything back, and the fine has an end', () => {
  const wrong = Array.from({ length: 9 }, () => ({
    piece: 'receipt' as const,
    bin: 'paper' as const,
  }))
  const { trash, fine } = inspected({ pile: ['jar'], since: now, wrong }, now)
  assert.equal(fine, MAX_FINE)
  assert.equal(trash.pile?.length, MAX_PILE)
  assert.deepEqual(trash.wrong, [])
  assert.equal(trash.warned, true)
})

test('the diary says what he found', () => {
  assert.equal(
    report([{ piece: 'eggshells', bin: 'paper' }]),
    'Herr Brammer went through the bins and found some egg shells in the Papier. Everything is back in your kitchen, and there is a sign.',
  )
  assert.match(
    report([
      { piece: 'tumbler', bin: 'glass' },
      { piece: 'mug', bin: 'glass' },
    ]),
    /found a drinking glass in the Altglas, and 1 more\./,
  )
})

test('you have to be downstairs to sort', () => {
  assert.ok(isNear({ x: 24, z: 51 }))
  assert.ok(!isNear({ x: 6.2, z: -4.4 }))
  assert.ok(!isNear({ x: 21, z: 60 }))
})
