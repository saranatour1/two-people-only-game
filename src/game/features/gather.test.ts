import assert from 'node:assert/strict'
import { test } from 'node:test'
import { actionsAt, nearestSpot } from '../world/spot.ts'
import type { Additions, FeatureIcon } from './feature.ts'
import { gather } from './gather.ts'

const nothing = () => undefined
const icon = (label: string, urgent?: boolean): FeatureIcon => ({
  label,
  Icon: () => null,
  run: nothing,
  urgent,
})
const from = (...list: Array<Additions>) =>
  gather(list.map((added, index) => [`feature-${index}`, added] as const))

test('features that add nothing leave the game as it was', () => {
  const { spots, scenes, sheet, notice, icons } = from({}, {})
  assert.deepEqual([spots, scenes.flat, icons], [[], [], []])
  assert.deepEqual([sheet, notice], [null, null])
})

test('two icons at most, and the urgent ones first', () => {
  const { icons } = from(
    { icon: icon('wallet') },
    { icon: null },
    { icon: icon('bike') },
    { icon: icon('police', true) },
  )
  assert.deepEqual(
    icons.map(({ label }) => label),
    ['police', 'wallet'],
  )
})

test('the first feature with a sheet or a notice wins', () => {
  const { sheet, notice } = from(
    { sheet: null, notice: '' },
    { sheet: 'arrested', notice: 'Hands up' },
    { sheet: 'forum', notice: 'New post' },
  )
  assert.deepEqual([sheet, notice], ['arrested', 'Hands up'])
})

test('things land in the place they belong to', () => {
  const block = { x: 1, z: 1, w: 1, d: 1 }
  const { scenes, blocks } = from(
    { scenes: { town: 'bottles' }, blocks: { town: [block] } },
    { scenes: { town: 'bike', jail: 'visitor' } },
  )
  assert.deepEqual(
    scenes.town.map(({ node }) => node),
    ['bottles', 'bike'],
  )
  assert.equal(scenes.jail.length, 1)
  assert.deepEqual([blocks.town, blocks.flat], [[block], []])
})

const spot = (id: string, x: number, group?: string) => ({
  id,
  x,
  z: 0,
  y: 1,
  label: id,
  group,
  run: nothing,
})

test('spots of one group are offered together', () => {
  const spots = [spot('sit', 0, 'sofa'), spot('cup', 0), spot('nap', 0, 'sofa')]
  const ids = (near: number) =>
    actionsAt(spots, spots[near]).map(({ id }) => id)
  assert.deepEqual(ids(0), ['sit', 'nap'])
  assert.deepEqual(ids(1), ['cup'])
})

test('the closest spot within reach is the one you use', () => {
  const spots = [
    spot('far', 1),
    spot('close', 0.4),
    { ...spot('x', 9), reach: 1 },
  ]
  assert.equal(nearestSpot(spots, { x: 0, z: 0 }, 1.3)?.id, 'close')
  assert.equal(nearestSpot(spots, { x: 5, z: 0 }, 1.3), null)
})
