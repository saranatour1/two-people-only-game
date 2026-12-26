import assert from 'node:assert/strict'
import { test } from 'node:test'
import { actionsAt, nearestSpot } from '../world/spot.ts'
import type { Additions, FeatureIcon } from './feature.ts'
import { gather, toDo } from './gather.ts'
import type { Spot } from '../world/spot.ts'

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

test('one thing is next, and the rest waits behind it', () => {
  const { icons } = from(
    { icon: icon('trash') },
    { icon: null },
    { icon: { ...icon('basket'), leads: true } },
    { icon: icon('police', true) },
  )
  const goal = icon('get engaged')
  const labels = (list: ReadonlyArray<FeatureIcon>) => {
    const { next, others } = toDo(list, goal)
    return [next, ...others].map((one) => one?.label)
  }
  assert.deepEqual(labels(icons), ['police', 'get engaged', 'trash', 'basket'])
  assert.deepEqual(labels(icons.slice(0, 2)), [
    'basket',
    'get engaged',
    'trash',
  ])
  assert.deepEqual(labels(icons.slice(0, 1)), ['get engaged', 'trash'])
  assert.equal(toDo(icons.slice(0, 1), null).next?.label, 'trash')
  assert.deepEqual(toDo([], null), { next: null, others: [] })
})

test('what two of them ask for is only there once', () => {
  const work = { ...icon('Earn some money'), leads: true }
  const { next, others } = toDo(
    [work, icon('trash'), icon('trash')],
    icon('Earn some money'),
  )
  assert.equal(next, work)
  assert.deepEqual(
    others.map(({ label }) => label),
    ['trash'],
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
    actionsAt(spots, spots[near], { x: 0, z: 0 }).map(({ id }) => id)
  assert.deepEqual(ids(0), ['sit', 'nap'])
  assert.deepEqual(ids(1), ['cup'])
})

test('in a car, only what the car offers counts', () => {
  const bus = from(
    { spots: [spot('shop', 0)] },
    { spots: [spot('get-out', 0)], alone: true },
    { spots: [spot('bench', 0)] },
  )
  assert.ok(bus.alone)
  assert.deepEqual(
    bus.spots.map(({ id }) => id),
    ['get-out'],
  )
  assert.ok(!from({ spots: [spot('shop', 0)] }).alone)
})

test('on a bike, what you can reach from it counts as well', () => {
  const bike = from(
    { spots: [spot('shop', 0), { ...spot('bottles', 0), aboard: true }] },
    { spots: [spot('get-off', 0)], alone: true },
  )
  assert.deepEqual(
    bike.spots.map(({ id }) => id),
    ['bottles', 'get-off'],
  )
})

test('the pet comes first, on the sofa and beside it', () => {
  const pet = { ...spot('stroke', 0.6, 'pet'), first: true, reach: 1.2 }
  const sofa = spot('sit', 0, 'sofa')
  const bed = spot('lie', 9, 'bed')
  const ids = (spots: Array<Spot>, near: Spot) =>
    actionsAt(spots, near, { x: 0, z: 0 }).map(({ id }) => id)
  const onSofa = { ...pet, group: 'sofa' }
  assert.deepEqual(ids([sofa, onSofa], sofa), ['stroke', 'sit'])
  assert.deepEqual(ids([sofa, bed, pet], pet), ['stroke', 'sit'])
  assert.deepEqual(ids([sofa, bed, pet], sofa), ['sit', 'stroke'])
  assert.deepEqual(ids([sofa, bed, { ...pet, x: 1.25 }], sofa), ['sit'])
  assert.deepEqual(ids([spot('bowl', 0), pet], spot('bowl', 0)), ['bowl'])
})

test('a ringing phone is answered instead of opened', () => {
  assert.equal(from({}, { onPhone: null }).onPhone, null)
  assert.equal(from({ onPhone: null }, { onPhone: nothing }).onPhone, nothing)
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

test('a message from a stranger waits in the one Messages app', () => {
  const opened: Array<string> = []
  const messages = (count: number): Additions => ({
    apps: [
      {
        id: 'messages',
        label: 'Messages',
        Icon: () => null,
        on: 'both',
        count,
        run: () => opened.push('partner'),
      },
    ],
  })
  const stranger = { strangersMessage: () => opened.push('stranger') }
  const appOf = (count: number, ...more: Array<Additions>) => {
    const { apps } = from(...more, messages(count))
    assert.equal(apps.length, 1)
    apps[0].run()
    return apps[0].count
  }
  assert.equal(appOf(0), 0)
  assert.equal(appOf(0, stranger), 1)
  assert.equal(appOf(2, stranger), 3)
  assert.deepEqual(opened, ['partner', 'stranger', 'partner'])
})
