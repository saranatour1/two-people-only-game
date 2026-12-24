import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { FLAT_LEVEL } from '../../world/levels.ts'
import { isFree } from '../../world/path.ts'
import { chase, giveUp } from './chase.ts'
import {
  HAND_FROM_FEET,
  THREAD_LENGTH_M,
  drag,
  endOf,
  handOf,
  pickUp,
  pull,
  thread,
} from './thread.ts'

const FRAME = 1 / 60
const RADIUS = 0.2
/** Room in every direction, and the same with the furniture. */
const EMPTY = { ...FLAT_LEVEL, blocks: [] }
const holder = { x: 0, z: 0, turn: Math.PI / 2 }
const pet = { x: -3, z: 0, turn: 0 }

beforeEach(() => {
  giveUp()
  Object.assign(holder, { x: 0, z: 0, turn: Math.PI / 2 })
  Object.assign(pet, { x: -3, z: 0, turn: 0 })
  pickUp('own', () => holder)
})

const wait = (
  seconds: number,
  {
    speed = 0,
    floor = EMPTY,
    each = () => {},
  }: { speed?: number; floor?: typeof EMPTY; each?: () => void } = {},
) => {
  for (let time = 0; time < seconds; time += FRAME) {
    holder.x += Math.sin(holder.turn) * speed * FRAME
    holder.z += Math.cos(holder.turn) * speed * FRAME
    drag(floor, handOf(holder), FRAME)
    each()
  }
}

/** One frame of a pet that can run straight to where it wants to be. */
const hunt = () => {
  const does = chase(
    EMPTY,
    pet,
    { radius: RADIUS, reach: 0.55, isTaken: () => false },
    FRAME,
  )
  if (!does) return
  if ('at' in does) {
    Object.assign(pet, { x: does.at.x, z: does.at.z, turn: does.turn })
    return
  }
  const { x, z } = does.runs
  const away = Math.hypot(x - pet.x, z - pet.z)
  const share = Math.min(1, (2.8 * FRAME) / Math.max(away, 0.001))
  pet.x += (x - pet.x) * share
  pet.z += (z - pet.z) * share
}

test('it falls to the floor and follows whoever drags it', () => {
  wait(1)
  assert.ok(endOf()!.y < 0.05)
  wait(2, { speed: 2.3 })
  const end = endOf()!
  const behind = holder.x - end.x
  assert.ok(end.y < 0.05, `the end hangs at ${end.y}`)
  assert.ok(behind > 1 && behind < THREAD_LENGTH_M, `${behind} m behind`)
  assert.equal(thread.points[0].y, HAND_FROM_FEET.y)
})

test('it never gets much longer than it is', () => {
  holder.x = -6
  wait(2.9, {
    speed: 4.2,
    each: () => {
      const { points } = thread
      const long = points
        .slice(1)
        .reduce(
          (sum, { x, y, z }, index) =>
            sum +
            Math.hypot(
              x - points[index].x,
              y - points[index].y,
              z - points[index].z,
            ),
          0,
        )
      assert.ok(long < THREAD_LENGTH_M * 1.1, `${long} m long`)
    },
  })
})

test('the end goes round the furniture, where a pet can get at it', () => {
  // Past the front of the sofa and the coffee table.
  Object.assign(holder, { x: 1.7, z: 4.3, turn: Math.PI })
  wait(2.5, {
    speed: 2,
    floor: FLAT_LEVEL,
    each: () => {
      const end = endOf()!
      if (end.y < 0.3) assert.ok(isFree(FLAT_LEVEL, end, -0.001))
    },
  })
})

test('a pet catches it, and only once until somebody pulls', () => {
  wait(5, { each: hunt })
  assert.equal(thread.catches, 1)
  assert.ok(thread.held)
  pull()
  assert.equal(thread.held, null)
  wait(4, { each: hunt })
  assert.equal(thread.catches, 2)
})

test('it slips out from under its paws when you walk on', () => {
  wait(4, { each: hunt })
  assert.ok(thread.held)
  wait(1.5, { speed: 2.3, each: hunt })
  assert.equal(thread.held, null)
  // And then it runs after you again.
  wait(4, { each: hunt })
  assert.equal(thread.catches, 2)
})

test('a thread that lies still gets boring, until it moves', () => {
  wait(20, { each: hunt })
  assert.equal(thread.catches, 1)
  assert.equal(thread.held, null)
  wait(1, { speed: 2.3, each: hunt })
  wait(4, { each: hunt })
  assert.equal(thread.catches, 2)
})

test('it lets go when it has something better to do', () => {
  wait(4, { each: hunt })
  assert.ok(thread.held)
  giveUp()
  assert.equal(thread.held, null)
})
