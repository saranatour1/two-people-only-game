import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import {
  INDOORS,
  OUTDOORS,
  advance,
  dodge,
  follow,
  gesture,
  hold,
  jump,
  newMover,
  signalOf,
  stop,
  stubToe,
} from './movement.ts'
import type { Mover } from './movement.ts'
import { MOVES, readSignal } from './moves.ts'

mock.timers.enable({ apis: ['Date'], now: 0 })

const NORTH = { x: 0, z: 1 }
const FRAME = 1 / 60

function go(mover: Mover, wanted: typeof NORTH | null, seconds: number) {
  const at = { x: 0, z: 0 }
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    const { way, distance } = advance(mover, wanted, INDOORS, FRAME)
    at.x += way.x * distance
    at.z += way.z * distance
  }
  return at
}

test('running covers more ground than walking, and crouching less', () => {
  const walking = go(newMover(), NORTH, 1).z
  const running = go({ ...newMover(), running: true }, NORTH, 1).z
  const crouching = go({ ...newMover(), crouching: true }, NORTH, 1).z
  assert.ok(running > walking * 1.8)
  assert.ok(crouching < walking * 0.7)
  assert.ok(crouching > 0.9)
})

test('letting go stops you within half a step', () => {
  const mover = { ...newMover(), running: true }
  go(mover, NORTH, 1)
  assert.ok(go(mover, null, 1).z < 0.4)
  assert.equal(mover.speed, 0)
})

test('a dodge rolls the way you go, whatever the keys say meanwhile', () => {
  const mover = newMover()
  dodge(mover, { going: { x: 1, z: 0 }, turn: 0 })
  assert.equal(mover.doing?.id, 'roll')
  const at = go(mover, NORTH, 0.8)
  assert.ok(at.x > 2.8 && at.x < 3.6)
  assert.ok(Math.abs(at.z) < 0.15)
  assert.equal(mover.doing, null)
})

test('a dodge from standing hops back and keeps looking ahead', () => {
  const mover = newMover()
  dodge(mover, { going: null, turn: 0 })
  assert.equal(mover.doing?.id, 'hop')
  assert.equal(advance(mover, null, INDOORS, FRAME).turn, null)
  assert.ok(go(mover, null, 0.5).z < -1)
})

test('with your hands full you do not roll', () => {
  const mover = { ...newMover(), handsFull: true }
  dodge(mover, { going: NORTH, turn: 0 })
  assert.equal(mover.doing?.id, 'hop')
})

test('a second jump or dodge waits for the first', () => {
  const mover = newMover()
  jump(mover)
  jump(mover)
  dodge(mover, { going: NORTH, turn: 0 })
  assert.deepEqual(mover.doing, { id: 'jump', count: 1 })
  go(mover, null, 0.9)
  jump(mover)
  assert.deepEqual(mover.doing, { id: 'jump', count: 2 })
})

test('a stubbed toe stops you, and then lets you go again', () => {
  const mover = { ...newMover(), running: true }
  go(mover, NORTH, 1)
  stubToe(mover)
  assert.equal(go(mover, NORTH, 1.5).z, 0)
  assert.equal(readSignal(signalOf(mover)).doing?.id, 'toe')
  go(mover, NORTH, 1)
  assert.equal(mover.doing, null)
  assert.ok(go(mover, NORTH, 0.5).z > 1)
})

test('you keep going while you jump', () => {
  const mover = newMover()
  go(mover, NORTH, 0.5)
  jump(mover)
  assert.ok(go(mover, NORTH, 0.5).z > 0.9)
  assert.equal(mover.doing?.id, 'jump')
})

test('walking off ends a gesture, and so does doing it again', () => {
  const mover = newMover()
  gesture(mover, 'dance')
  go(mover, null, 5)
  assert.equal(mover.doing?.id, 'dance')
  go(mover, NORTH, 0.1)
  assert.equal(mover.doing, null)
  gesture(mover, 'dance')
  gesture(mover, 'dance')
  assert.equal(mover.doing, null)
})

test('the partner is told about moves and crouching', () => {
  const mover = newMover()
  assert.equal(signalOf(mover), undefined)
  mover.crouching = true
  assert.equal(readSignal(signalOf(mover)).crouching, true)
  mover.crouching = false
  gesture(mover, 'wave')
  assert.deepEqual(readSignal(signalOf(mover)).doing, { id: 'wave', count: 1 })
  stop(mover)
  assert.equal(signalOf(mover), undefined)
})

test('a wave that is over can be repeated right away', () => {
  const mover = newMover()
  gesture(mover, 'wave')
  gesture(mover, 'wave')
  assert.deepEqual(mover.doing, { id: 'wave', count: 2 })
})

test('a dodge takes you equally far on a slow computer', () => {
  const far = [1 / 144, 1 / 10].map((frame) => {
    const mover = newMover()
    dodge(mover, { going: null, turn: 0 })
    let distance = 0
    while (mover.busy > 0)
      distance += advance(mover, null, INDOORS, frame).distance
    return distance
  })
  assert.ok(Math.abs(far[0] - far[1]) < 0.01)
})

test('the partner hears about a hop that was over too soon', () => {
  const mover = newMover()
  dodge(mover, { going: null, turn: 0 })
  while (mover.busy > 0) advance(mover, null, INDOORS, 0.1)
  assert.deepEqual(signalOf(mover, 0), { id: 'hop', count: 1 })
  assert.equal(signalOf(mover, 1), undefined)
})

test('a move from a newer version of the game is ignored', () => {
  for (const id of ['moonwalk', 'toString', '__proto__'])
    assert.equal(readSignal({ id, count: 1 }).doing, null)
})

test('a running partner stays close and keeps a steady rhythm', () => {
  const shown = { x: 0, z: 0, turn: 0, speed: 0 }
  const target = { x: 0, z: 0, turn: 0 }
  const speeds: Array<number> = []
  for (let frame = 0; frame < 240; frame++) {
    if (frame % 12 === 0) target.z = frame * FRAME * 5.8
    follow(shown, target, FRAME)
    if (frame > 120) speeds.push(shown.speed)
  }
  assert.ok(target.z - shown.z < 2)
  assert.ok(Math.min(...speeds) > 4.4 && Math.max(...speeds) < 7.2)
})

test('holding hands goes on while walking, a phone call does not', () => {
  const mover = newMover()
  hold(mover, 'hand-left')
  go(mover, NORTH, 1)
  assert.equal(mover.doing?.id, 'hand-left')
  hold(mover, 'phone')
  go(mover, NORTH, 0.1)
  assert.equal(mover.doing, null)
  hold(mover, 'hand-left')
  hold(mover, null)
  assert.equal(mover.doing, null)
})

test('every move fits in what the server passes on', () => {
  for (const id of Object.keys(MOVES)) assert.ok(id.length <= 20, id)
})

test('turning back stops you first, and a gentle bend does not', () => {
  const running = () => {
    const mover = newMover()
    mover.running = true
    for (let i = 0; i < 60; i++) advance(mover, { x: 0, z: 1 }, OUTDOORS, 0.016)
    return mover
  }
  const back = running()
  assert.ok(advance(back, { x: 0, z: -1 }, OUTDOORS, 0.016).distance < 0.03)
  const bend = running()
  const { speed } = bend
  advance(bend, { x: Math.sin(0.1), z: Math.cos(0.1) }, OUTDOORS, 0.016)
  assert.ok(bend.speed > speed * 0.99)
})
