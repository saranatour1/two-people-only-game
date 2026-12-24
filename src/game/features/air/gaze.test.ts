import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LIVING_ROOM_WINDOW } from '../../outdoors/places.ts'
import { WINDOW as HERS } from '../people/grandma.ts'
import { eyesAt, gaze, lookAtPointer, lookTo } from './gaze.ts'
import { WINDOW, isAtWindow, lookoutAt } from './places.ts'

const CHAIRS = ['front', 'aside'] as const
/** Metres in front of the wall. */
const outside = ({ x, z }: { x: number; z: number }) =>
  (x - LIVING_ROOM_WINDOW.x) * Math.sin(LIVING_ROOM_WINDOW.turn) +
  (z - LIVING_ROOM_WINDOW.z) * Math.cos(LIVING_ROOM_WINDOW.turn)

test('behind a shut window your eyes stay in the room', () => {
  for (const window of ['closed', 'tilted'] as const) {
    lookTo(window, 9, 9)
    const eyes = eyesAt(window, gaze)
    assert.ok(outside(eyes) < -0.5)
    assert.ok(Math.abs(gaze.right) < 0.5, 'you would look at the wall')
  }
})

test('you can lean out of an open one and see the neighbour', () => {
  lookAtPointer('open', 1, 0)
  const eyes = eyesAt('open', gaze)
  assert.ok(outside(eyes) > 0.3)
  const [x, z] = [HERS.x - eyes.x, HERS.z - eyes.z]
  const off = (x * eyes.way.x + z * eyes.way.z) / Math.hypot(x, z)
  assert.ok(off > Math.cos(0.5), 'her window is out of the picture')
  // Closing it brings your head back in.
  lookTo('closed', gaze.right, gaze.up)
  assert.ok(gaze.right < 0.5)
})

test('whoever looks out can be seen from the street', () => {
  for (const chair of CHAIRS) {
    const at = lookoutAt(chair)
    assert.ok(isAtWindow(at), chair)
    assert.ok(Math.abs(at.z - WINDOW.z) < WINDOW.width / 2, chair)
    assert.ok(!isAtWindow({ ...at, turn: 0 }), 'with their back to it')
  }
  assert.ok(!isAtWindow({ x: 0, z: 0, turn: -Math.PI / 2 }))
})
