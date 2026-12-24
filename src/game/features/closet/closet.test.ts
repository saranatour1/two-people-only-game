import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FLAT_LEVEL } from '../../world/levels.ts'
import { findPath, isFree } from '../../world/path.ts'
import {
  RESTING_PLACES,
  SULKING_PLACES,
  petRadius,
} from '../../world/pet-places.ts'
import { OPEN_DOORS, BESIDE_DOORS, standFor } from './places.ts'
import { besideOn, changeInto, dyeOf } from './rail.ts'

const LOOK = {
  person: 'sprout',
  outfit: 'hoodie',
  skin: null,
  eyes: null,
  hair: null,
  top: 'red',
  bottom: 'navy',
  shoes: 'black',
  glasses: null,
  height: 0,
  width: 0,
} as const

const OPEN = { ...FLAT_LEVEL, blocks: [...FLAT_LEVEL.blocks, ...OPEN_DOORS] }

test('clothes keep their colors when you change and change back', () => {
  const dress = changeInto(LOOK, {}, 'dress')
  assert.equal(dress.look.outfit, 'dress')
  assert.equal(dress.look.top, null)
  assert.equal(dress.look.shoes, 'black')
  assert.deepEqual(dyeOf(dress.dyes, 'hoodie'), { top: 'red', bottom: 'navy' })
  assert.deepEqual(changeInto(dress.look, dress.dyes, 'hoodie').look, LOOK)
})

test('the rail goes round at both ends', () => {
  const all = ['a', 'b', 'c']
  assert.equal(besideOn(all, 'c', 1), 'a')
  assert.equal(besideOn(all, 'a', -1), 'c')
})

test('there is room to stand beside the open doors, for each of you', () => {
  for (const stand of BESIDE_DOORS) assert.ok(isFree(OPEN, stand, 0.26))
  assert.equal(standFor(0, null), BESIDE_DOORS[0])
  assert.equal(standFor(0, BESIDE_DOORS[0]), BESIDE_DOORS[1])
  assert.equal(standFor(1, BESIDE_DOORS[0]), BESIDE_DOORS[1])
})

test('pets get past the open doors', () => {
  for (const climbs of [true, false])
    for (const from of [...RESTING_PLACES, ...SULKING_PLACES])
      for (const to of [...RESTING_PLACES, ...SULKING_PLACES])
        assert.ok(findPath(OPEN, from, to, petRadius(climbs)))
})
