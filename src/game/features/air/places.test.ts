import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FLAT_LEVEL, beside, inHall } from '../../world/levels.ts'
import { SEATS, seatAt } from '../../world/seats.ts'
import {
  CHAIR,
  CHAIR_SEATS,
  CHAIR_PUSHED_M,
  blocksOf,
  chairOf,
  holdAt,
  lookoutAt,
  seatGroup,
} from './places.ts'

const RADIUS = 0.26
const CHAIRS = ['front', 'aside'] as const
const isFree = (
  blocks: ReadonlyArray<{ x: number; z: number; w: number; d: number }>,
  { x, z }: { x: number; z: number },
) =>
  x > FLAT_LEVEL.bounds.minX + RADIUS &&
  !blocks.some(
    (block) =>
      Math.abs(x - block.x) < block.w / 2 + RADIUS &&
      Math.abs(z - block.z) < block.d / 2 + RADIUS,
  )
const room = (
  chair: 'front' | 'aside',
  window: 'closed' | 'open' = 'closed',
) => [...FLAT_LEVEL.blocks, ...blocksOf(chair, window)]

test('you can walk away from the armchair, and stand where you move it from', () => {
  for (const chair of CHAIRS) {
    const seat = CHAIR_SEATS.find(({ id }) => id === seatGroup(chair))!
    for (const spot of seat.leave) assert.ok(isFree(room(chair), spot), chair)
    assert.ok(isFree(room(chair), holdAt(CHAIR[chair])), chair)
  }
})

test('there is room at the window once the armchair is out of the way', () => {
  const window = { x: -6.3, z: 1.1 }
  assert.ok(!isFree(room('front'), window))
  assert.ok(isFree(room('aside', 'open'), window))
})

test('nobody comes home into the armchair', () => {
  for (const chair of CHAIRS)
    for (const outfit of [0, 1] as const) {
      assert.ok(isFree(room(chair), inHall(outfit)))
      assert.ok(isFree(room(chair), beside(inHall(outfit), 0)))
    }
})

test('both of its places are told apart from each other and from other seats', () => {
  assert.equal(chairOf({}), 'front')
  assert.equal(chairOf({ aside: true }), 'aside')
  const all = [...SEATS, ...CHAIR_SEATS]
  for (const seat of CHAIR_SEATS)
    assert.equal(seatAt(all, 'flat', seat)?.id, seat.id)
})

test('you pull it backwards and push it forwards, always facing it', () => {
  const from = holdAt(CHAIR.front)
  const to = holdAt(CHAIR.aside)
  assert.equal(from.turn, to.turn)
  assert.ok(
    Math.abs(Math.hypot(to.x - from.x, to.z - from.z) - CHAIR_PUSHED_M) < 1e-9,
  )
  const away = {
    x: CHAIR.front.x - from.x,
    z: CHAIR.front.z - from.z,
  }
  assert.ok(Math.sin(from.turn) * away.x + Math.cos(from.turn) * away.z > 0.87)
})

test('there is room to look out, wherever the armchair is', () => {
  for (const chair of CHAIRS)
    for (const window of ['closed', 'open'] as const)
      if (chair === 'aside' || window === 'closed')
        assert.ok(
          isFree(room(chair, window), lookoutAt(chair)),
          `${chair} ${window}`,
        )
})
