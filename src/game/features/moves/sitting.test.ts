import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SEATS } from '../../world/seats.ts'
import { DINING_SEATS } from '../kitchen/places.ts'
import { SIT_DOWN_S, STANDS, edgeOf, sitter } from './sitting.ts'

const FRAME = 1 / 60
const sofa = SEATS.find(({ id }) => id === 'sofa-0')!
const still = { ...sofa.leave[0], turn: -Math.PI / 2, speed: 0 }
const apart = (
  one: { x: number; z: number },
  other: { x: number; z: number },
) => Math.hypot(one.x - other.x, one.z - other.z)

/** Lets time pass, and says where the body was on every frame. */
function play(
  body: ReturnType<typeof sitter>,
  seat: typeof sofa | null,
  now: typeof still,
  from: { x: number; z: number; turn: number },
  seconds: number,
) {
  const places = [from]
  for (let at = 0; at < seconds; at += FRAME)
    places.push(body.go(seat, now, places.at(-1)!, FRAME) ?? now)
  return places
}
const furthestStep = (places: ReturnType<typeof play>) =>
  Math.max(
    ...places.slice(1).map((place, index) => apart(place, places[index])),
  )

test('nobody jumps to a seat or away from it', () => {
  const body = sitter()
  const onSeat = { ...sofa, speed: 0 }
  const down = play(body, sofa, onSeat, still, 2.5)
  assert.ok(furthestStep(down) < 0.12)
  assert.ok(apart(down.at(-1)!, sofa) < 0.001)
  assert.ok(Math.abs(body.shown.up - 1) < 0.01)
  const up = play(body, null, still, down.at(-1)!, STANDS + 0.3)
  assert.ok(furthestStep(up) < 0.12)
  assert.ok(apart(up.at(-1)!, still) < 0.001)
  assert.equal(body.shown.up, 0)
})

test('whoever changes their mind halfway does not jump either', () => {
  for (const after of [0.2, 0.7, 1]) {
    const body = sitter()
    const down = play(body, sofa, { ...sofa, speed: 0 }, still, after)
    const up = play(body, null, still, down.at(-1)!, STANDS + 0.3)
    assert.ok(furthestStep(up) < 0.12, `after ${after} seconds`)
    assert.ok(apart(up.at(-1)!, still) < 0.001)
  }
})

test('whoever was there before you looked just sits', () => {
  const body = sitter()
  const place = body.go(sofa, { ...sofa, speed: 0 }, null, FRAME)
  assert.ok(place && place.seated && apart(place, sofa) < 0.001)
  assert.equal(body.shown.up, 1)
  assert.ok(SIT_DOWN_S < 1)
})

test('they come from the front, and at the table from the side', () => {
  const front = edgeOf(sofa, still)
  assert.ok(front.x > sofa.x + 0.5 && Math.abs(front.z - sofa.z) < 0.01)
  for (const chair of DINING_SEATS) {
    const side = edgeOf(chair, chair.leave[0])
    assert.ok(Math.abs(side.x - chair.x) > 0.4, chair.id)
  }
})
