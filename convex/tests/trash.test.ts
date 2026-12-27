import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOODS, TREATS } from '../lib/catalog.ts'
import { FOOD_IDS, isOnlyFromRiver } from '../lib/kitchen.ts'
import {
  BIN_IDS,
  BINS,
  CHECK_AFTER_MS,
  FREE_BOX_EVERY_MS,
  LEFT_BY_FOOD,
  LEFT_OF_PET_FOOD,
  MAX_FINE,
  MAX_PILE,
  PIECES,
  PIECE_IDS,
  RIGHT_IN_A_ROW_TO_MOVE_HIM,
  wholePile,
  afterInspection,
  hasFreeBox,
  isNear,
  isRight,
  leftWhenEaten,
  leftOfDish,
  inspectionReport,
  trashForBrowser,
  putInBin,
  takenOutOfBin,
  withPieces,
  withUsedBox,
  withoutFreeBox,
} from '../lib/trash.ts'
import type { Trash } from '../lib/trash.ts'

const now = 1_800_000_000_000

test('every bin has something to go in it, and every reason names the bin', () => {
  for (const bin of BIN_IDS)
    assert.ok(PIECE_IDS.some((piece) => isRight(piece, bin)))
  for (const { bin, why } of Object.values(PIECES))
    assert.ok(why.includes(BINS[bin].name), why)
})

test('without using anything there is no trash, however long you wait', () => {
  assert.deepEqual(wholePile(trashForBrowser({})), { pile: [], wrong: [] })
  const old: Trash = { pile: ['tin'], since: now - 1e9 }
  assert.deepEqual(wholePile(trashForBrowser(old)).pile, ['tin'])
})

test('a pack is only trash once the last one is out of it', () => {
  assert.deepEqual(leftWhenEaten({ stock: { egg: 5 } }, ['egg']), ['eggshells'])
  assert.deepEqual(leftWhenEaten({ stock: { egg: 6 } }, ['egg']), [
    'eggshells',
    'eggbox',
  ])
  assert.deepEqual(leftWhenEaten({ stock: { cheese: 1 } }, ['cheese']), [])
  assert.deepEqual(
    leftWhenEaten({ stock: { cheese: 1 }, table: ['cheese'] }, ['cheese']),
    ['cheese'],
  )
  assert.deepEqual(leftWhenEaten({ stock: { flour: 3 } }, ['flour']), [
    'flourbag',
  ])
})

test('a dish leaves what was in it, and everything for the pet its packaging', () => {
  const kitchen = { stock: { potato: 1, onion: 1, ham: 1 } }
  assert.deepEqual(leftWhenEaten(kitchen, ['potato', 'onion', 'ham']), [
    'peelings',
    'onionskins',
  ])
  for (const { id } of [...FOODS, ...TREATS])
    assert.ok(LEFT_OF_PET_FOOD[id], id)
})

test('all food in the kitchen leaves something, unless it was caught', () => {
  for (const id of FOOD_IDS)
    assert.ok(LEFT_BY_FOOD[id] || isOnlyFromRiver(id), id)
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

test('a home always finds its first free box, and the next one hours later', () => {
  assert.ok(hasFreeBox(undefined, now))
  assert.ok(hasFreeBox({}, now))
  const { boxFrom } = withoutFreeBox({}, now)!
  assert.equal(boxFrom, now + FREE_BOX_EVERY_MS)
  assert.ok(!hasFreeBox({ boxFrom }, boxFrom! - 1))
  assert.ok(hasFreeBox({ boxFrom }, boxFrom!))
  assert.ok(hasFreeBox(trashForBrowser({}), now))
  assert.ok(!hasFreeBox(trashForBrowser({ boxFrom }), now))
})

test('two people at the bin get one free box, and waiting saves up none', () => {
  const first = withoutFreeBox({ pile: ['tin'] }, now)!
  assert.deepEqual(first.pile, ['tin'])
  assert.equal(withoutFreeBox(first, now), null)
  const later = now + 100 * FREE_BOX_EVERY_MS
  const second = withoutFreeBox(first, later)!
  assert.equal(withoutFreeBox(second, later), null)
})

test('sorting and Herr Brammer do not bring the next free box closer', () => {
  const boxFrom = now + FREE_BOX_EVERY_MS
  const start: Trash = { pile: ['pizza', 'jar'], boxFrom }
  const wrong = putInBin(start, 'pizza', 'paper', now)!.trash
  const back = takenOutOfBin(wrong, { piece: 'pizza', bin: 'paper' })!
  const right = putInBin(wrong, 'jar', 'glass', now)!.trash
  for (const trash of [wrong, back, right, afterInspection(right).trash])
    assert.equal(trash.boxFrom, boxFrom)
})

test('the box of the pet is Papier, and waits while the pile is full', () => {
  const trash = withUsedBox({ pile: ['tin'] })!
  assert.deepEqual(trash.pile, ['tin', 'cardboard'])
  assert.ok(putInBin(trash, 'cardboard', 'paper', now)!.right)
  assert.deepEqual(withUsedBox({})!.pile, ['cardboard'])
  assert.equal(withUsedBox({ pile: Array(MAX_PILE).fill('tin') }), null)
})

test('an older page gets nothing that it cannot draw, and makes up nothing', () => {
  const trash: Trash = {
    pile: ['tin', 'kibble'],
    wrong: [{ piece: 'cap', bin: 'rest' }],
  }
  const { pile, wrong, since, all } = trashForBrowser(trash)
  assert.deepEqual([pile, wrong], [['tin'], []])
  assert.ok(since! > now + 1e12)
  assert.deepEqual(all, { pile: trash.pile, wrong: trash.wrong })
})

test('the right bin counts, and a whole row pays once', () => {
  let trash: Trash = { warned: true }
  for (let count = 1; count <= RIGHT_IN_A_ROW_TO_MOVE_HIM; count++) {
    const done = putInBin({ ...trash, pile: ['jar'] }, 'jar', 'glass', now)!
    assert.equal(done.right, true)
    assert.equal(done.paid, count === RIGHT_IN_A_ROW_TO_MOVE_HIM)
    trash = done.trash
  }
  assert.equal(trash.row, 0)
  assert.equal(trash.warned, undefined)
  assert.equal(putInBin({ pile: [] }, 'jar', 'glass', now), null)
})

test('a mistake ends the row, and can be taken back out in time', () => {
  const start: Trash = { pile: ['pizza'], row: 5 }
  const { trash, right } = putInBin(start, 'pizza', 'paper', now)!
  assert.equal(right, false)
  assert.equal(trash.row, 0)
  assert.equal(trash.checkAt, now + CHECK_AFTER_MS)
  const back = takenOutOfBin(trash, { piece: 'pizza', bin: 'paper' })!
  assert.deepEqual(back.pile, ['pizza'])
  assert.equal(back.checkAt, undefined)
  assert.equal(takenOutOfBin(back, { piece: 'pizza', bin: 'paper' }), null)
})

test('a second mistake does not buy more time', () => {
  const start: Trash = { pile: ['pizza', 'mug'] }
  const one = putInBin(start, 'pizza', 'paper', now)!.trash
  const two = putInBin(one, 'mug', 'glass', now + 1000)!.trash
  assert.equal(two.checkAt, now + CHECK_AFTER_MS)
  const left = takenOutOfBin(two, { piece: 'pizza', bin: 'paper' })!
  assert.equal(left.checkAt, now + CHECK_AFTER_MS)
})

test('Herr Brammer gives everything back, and the fine has an end', () => {
  const wrong = Array.from({ length: 9 }, () => ({
    piece: 'receipt' as const,
    bin: 'paper' as const,
  }))
  const { trash, fine } = afterInspection({ pile: ['jar'], wrong })
  assert.equal(fine, MAX_FINE)
  assert.equal(trash.pile?.length, MAX_PILE)
  assert.deepEqual(trash.wrong, [])
  assert.equal(trash.warned, true)
})

test('the diary says what he found', () => {
  assert.equal(
    inspectionReport([{ piece: 'eggshells', bin: 'paper' }]),
    'Herr Brammer went through the bins and found some egg shells in the Papier. Everything is back in your kitchen, and there is a sign.',
  )
  assert.match(
    inspectionReport([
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
