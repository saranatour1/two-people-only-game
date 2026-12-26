import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EGGS } from '../../../../convex/lib/eggs.ts'
import { COIN } from '../../../../convex/lib/death.ts'
import { trainFront } from '../death/railway.ts'
import { EGG_SPOTS, eggsOut } from './eggs.ts'
import { isInAnimal, isTrainNear } from './moments.ts'

const idsOut = (found: ReadonlyArray<string>, hour: number) =>
  eggsOut(found, hour).map(({ id }) => id)

test('everything that lies around is an easter egg', () => {
  const known = EGGS.map(({ id }) => id)
  for (const { id } of EGG_SPOTS) assert.ok(known.includes(id), id)
})

test('the sheep is only out at night', () => {
  for (const hour of [22, 23.9, 0, 3.9])
    assert.ok(idsOut([], hour).includes('sheep'), `${hour}`)
  for (const hour of [4, 12, 21.9])
    assert.ok(!idsOut([], hour).includes('sheep'), `${hour}`)
})

test('the gnome moves in once you have met him', () => {
  assert.ok(!idsOut(['duck'], 12).includes('lodger'))
  assert.ok(idsOut(['gnome'], 12).includes('lodger'))
})

test('the driver sees whoever stands at the station, while a train passes', () => {
  const passing = Array.from({ length: 200 }, (_, index) => index * 500).filter(
    (now) => isTrainNear(COIN, now),
  )
  assert.ok(passing.length > 0)
  for (const now of passing) assert.notEqual(trainFront(now), null)
  assert.ok(passing.length < 200 * 0.3)
  assert.ok(!passing.some((now) => isTrainNear({ x: 26, z: 57 }, now)))
})

test('a pet only understands its own language', () => {
  for (const message of ['meow', 'Miau!', 'MEEEOOW meow', 'mew', 'miaow'])
    assert.ok(isInAnimal(message, 'cat'), message)
  for (const message of ['woof', 'Wuff wuff!', 'wau', 'bark'])
    assert.ok(isInAnimal(message, 'dog'), message)
  for (const message of ['', '?!', 'the cat said meow', 'wow', 'woof', 'mow'])
    assert.ok(!isInAnimal(message, 'cat'), message)
  assert.ok(!isInAnimal('meow', 'dog'))
})
