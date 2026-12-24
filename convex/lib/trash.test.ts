import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOODS, TREATS } from './catalog.ts'
import { FOOD_IDS, isCaught } from './kitchen.ts'
import {
  BIN_IDS,
  BINS,
  CHECK_AFTER_MS,
  LEFT_BY_FOOD,
  LEFT_OF_FOOD,
  MAX_FINE,
  MAX_PILE,
  PIECES,
  PIECE_IDS,
  ROW,
  allOf,
  inspected,
  isNear,
  isRight,
  leftBy,
  leftOfDish,
  report,
  shownOf,
  sorted,
  takenOut,
  withPieces,
} from './trash.ts'
import type { Trash } from './trash.ts'

const now = 1_800_000_000_000

test('every bin has something to go in it, and every reason names the bin', () => {
  for (const bin of BIN_IDS)
    assert.ok(PIECE_IDS.some((piece) => isRight(piece, bin)))
  for (const { bin, why } of Object.values(PIECES))
    assert.ok(why.includes(BINS[bin].name), why)
})

test('without using anything there is no trash, however long you wait', () => {
  assert.deepEqual(allOf(shownOf({})), { pile: [], wrong: [] })
  const old: Trash = { pile: ['tin'], since: now - 1e9 }
  assert.deepEqual(allOf(shownOf(old)).pile, ['tin'])
})

test('a pack is only trash once the last one is out of it', () => {
  assert.deepEqual(leftBy({ stock: { egg: 5 } }, ['egg']), ['eggshells'])
  assert.deepEqual(leftBy({ stock: { egg: 6 } }, ['egg']), [
    'eggshells',
    'eggbox',
  ])
  assert.deepEqual(leftBy({ stock: { cheese: 1 } }, ['cheese']), [])
  // The last one of it lies on the table.
  assert.deepEqual(
    leftBy({ stock: { cheese: 1 }, table: ['cheese'] }, ['cheese']),
    ['cheese'],
  )
  assert.deepEqual(leftBy({ stock: { flour: 3 } }, ['flour']), ['flourbag'])
})

test('a dish leaves what was in it, and everything for the pet its packaging', () => {
  const kitchen = { stock: { potato: 1, onion: 1, ham: 1 } }
  assert.deepEqual(leftBy(kitchen, ['potato', 'onion', 'ham']), [
    'peelings',
    'onionskins',
  ])
  for (const { id } of [...FOODS, ...TREATS]) assert.ok(LEFT_OF_FOOD[id], id)
})

test('all food in the kitchen leaves something, unless it was caught', () => {
  for (const id of FOOD_IDS) assert.ok(LEFT_BY_FOOD[id] || isCaught(id), id)
})

test('leftovers with meat or fish are not Bio', () => {
  assert.equal(leftOfDish('noodles'), 'leftovers')
  assert.equal(leftOfDish('potatoes'), 'meat')
  assert.equal(leftOfDish('fishSoup'), 'meat')
  assert.equal(leftOfDish('from long ago'), 'leftovers')
})

test('scraps go on one heap, and a full pile takes nothing more', () => {
  const two = withPieces({}, ['peelings', 'tin', 'peelings', 'tin'])
  assert.deepEqual(two.pile, ['peelings', 'tin', 'tin'])
  const full = withPieces({}, Array(MAX_PILE + 3).fill('tin'))
  assert.equal(full.pile?.length, MAX_PILE)
})

test('an older page gets nothing that it cannot draw, and makes up nothing', () => {
  const trash: Trash = {
    pile: ['tin', 'kibble'],
    wrong: [{ piece: 'cap', bin: 'rest' }],
  }
  const { pile, wrong, since, all } = shownOf(trash)
  assert.deepEqual([pile, wrong], [['tin'], []])
  assert.ok(since! > now + 1e12)
  assert.deepEqual(all, { pile: trash.pile, wrong: trash.wrong })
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
  const start: Trash = { pile: ['pizza'], row: 5 }
  const { trash, right } = sorted(start, 'pizza', 'paper', now)!
  assert.equal(right, false)
  assert.equal(trash.row, 0)
  assert.equal(trash.checkAt, now + CHECK_AFTER_MS)
  const back = takenOut(trash, { piece: 'pizza', bin: 'paper' })!
  assert.deepEqual(back.pile, ['pizza'])
  assert.equal(back.checkAt, undefined)
  assert.equal(takenOut(back, { piece: 'pizza', bin: 'paper' }), null)
})

test('a second mistake does not buy more time', () => {
  const start: Trash = { pile: ['pizza', 'mug'] }
  const one = sorted(start, 'pizza', 'paper', now)!.trash
  const two = sorted(one, 'mug', 'glass', now + 1000)!.trash
  assert.equal(two.checkAt, now + CHECK_AFTER_MS)
  const left = takenOut(two, { piece: 'pizza', bin: 'paper' })!
  assert.equal(left.checkAt, now + CHECK_AFTER_MS)
})

test('Herr Brammer gives everything back, and the fine has an end', () => {
  const wrong = Array.from({ length: 9 }, () => ({
    piece: 'receipt' as const,
    bin: 'paper' as const,
  }))
  const { trash, fine } = inspected({ pile: ['jar'], wrong })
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
