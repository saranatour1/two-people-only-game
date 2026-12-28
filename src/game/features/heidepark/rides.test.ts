import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { BLOCKS, PLATFORMS, inPark, isWet, offPath } from './layout.ts'
import { kalmarTrack, nachtflugTrack } from './coasters.ts'
import {
  RIDES,
  awayFrom,
  seatedAt,
  seatedOn,
  viewOf,
  waitingGroup,
} from './rides.ts'
import type { Attraction, Seat } from './rides.ts'

const NOW = 1_800_000_000_000
const BODY = 0.26
const newFrame = () => ({ at: new Vector3(), turn: new Quaternion() })
const seatsOf = ({ groups, rows }: Attraction): Array<Seat> =>
  Array.from({ length: groups * rows * 2 }, (_, i) => ({
    group: Math.floor(i / 2 / rows),
    row: Math.floor(i / 2) % rows,
    side: (i % 2) as 0 | 1,
  }))
const isFree = (at: { x: number; z: number }) =>
  inPark(at, -BODY) &&
  !isWet(at, BODY) &&
  BLOCKS.every(
    ({ x, z, w, d }) =>
      Math.abs(at.x - x) >= w / 2 + BODY || Math.abs(at.z - z) >= d / 2 + BODY,
  )

test('where somebody stands says which ride and which seat is theirs', () => {
  for (const ride of RIDES)
    for (const seat of seatsOf(ride)) {
      const { x, z } = ride.spotOf(seat)
      const rounded = { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) }
      const found = seatedOn(rounded)
      assert.equal(found?.ride.id, ride.id)
      assert.deepEqual(found?.seat, seat)
    }
  assert.equal(seatedOn({ x: 0, z: 0 }), null)
  assert.equal(seatedAt({ x: 0, z: 0 }, NOW), null)
})

test('two people in a row sit beside each other the whole way', () => {
  for (const ride of RIDES)
    for (let t = 0; t < 180_000; t += 437) {
      const [one, other] = ([0, 1] as const).map(
        (side) =>
          ride.frame({ group: 0, row: 0, side }, NOW + t, newFrame()).at,
      )
      const apart = one.distanceTo(other)
      assert.ok(apart > 0.6 && apart < 1.4, `${ride.id}: ${apart} m at ${t}`)
    }
})

test('nobody jumps while they sit in a ride', () => {
  for (const ride of RIDES)
    for (let group = 0; group < ride.groups; group++) {
      const seat = { group, row: 0, side: 0 } as const
      const before = newFrame()
      const { back, leaves } = ride.at(group, NOW)
      const from = NOW + Math.max(back, leaves) - NOW
      const start = ride.at(group, from + 50)
      ride.frame(seat, from + 50, before)
      for (let now = from + 100; now < start.back - 60; now += 50) {
        const next = ride.frame(seat, now, newFrame())
        const metres = next.at.distanceTo(before.at)
        assert.ok(metres < 1.7, `${ride.id} moves ${metres} m at ${now - from}`)
        assert.ok(
          next.turn.angleTo(before.turn) < 0.4,
          `${ride.id} turns too fast at ${now - from}`,
        )
        before.at.copy(next.at)
        before.turn.copy(next.turn)
      }
    }
})

test('everybody gets a turn, and is back when it says so', () => {
  for (const ride of RIDES)
    for (let group = 0; group < ride.groups; group++) {
      let waited = 0
      const STEP = 500
      for (let t = 0; t < 240_000; t += STEP) {
        const { isIn, leaves, back } = ride.at(group, NOW + t)
        assert.ok(leaves > NOW + t && back > NOW + t, `${ride.id} at ${t}`)
        if (isIn) {
          waited += STEP
          assert.ok(back > leaves)
          assert.equal(ride.at(group, leaves + 5).isIn, false)
          assert.equal(ride.at(group, back + 5).isIn, true)
        }
      }
      assert.ok(waited > 20_000, `${ride.id} waits ${waited} ms`)
    }
})

test('you can stand where you get on and where you get off', () => {
  for (const ride of RIDES)
    for (const seat of seatsOf(ride))
      for (const at of [ride.exit(seat), (ride.stepOff ?? ride.exit)(seat)]) {
        assert.ok(isFree(at), `${ride.id} at ${at.x}, ${at.z}`)
        assert.ok(awayFrom(ride, at) < 5, `${ride.id} is out of reach`)
      }
})

test('the platforms are dry and beside a path', () => {
  for (const [name, { x, z, w, d }] of Object.entries(PLATFORMS)) {
    let nearest = Infinity
    for (const dx of [-0.5, 0, 0.5])
      for (const dz of [-0.5, 0, 0.5]) {
        const at = { x: x + dx * w, z: z + dz * d }
        assert.equal(isWet(at, 0.1), false, name)
        nearest = Math.min(nearest, offPath(at))
      }
    assert.ok(nearest < 9, `${name} is ${nearest} m from a path`)
  }
})

test('the little train goes from one station to the other', () => {
  const train = RIDES.find(({ id }) => id === 'heidebahn')!
  const now = train.at(0, NOW).back + 1000
  for (const [group, area] of [
    PLATFORMS.heidebahnWest,
    PLATFORMS.heidebahnEast,
  ].entries()) {
    assert.equal(waitingGroup(train, now, area), group)
    const seat = { group, row: 0, side: 0 } as const
    const starts = train.frame(seat, now, newFrame()).at
    assert.ok(Math.hypot(starts.x - area.x, starts.z - area.z) < 13)
    const other = group ? PLATFORMS.heidebahnWest : PLATFORMS.heidebahnEast
    const ends = train.frame(seat, train.at(group, now).back - 1, newFrame()).at
    assert.ok(Math.hypot(ends.x - other.x, ends.z - other.z) < 13)
  }
})

test('the new roller coasters close and keep clear of themselves', () => {
  for (const { spots, long, takes } of [kalmarTrack(), nachtflugTrack()]) {
    assert.ok(takes > 45 && takes < 75)
    assert.ok(spots[0].distanceTo(spots.at(-1)!) < 0.8)
    assert.ok(Math.min(...spots.map(({ y }) => y)) > 0.3)
    const apart = 40
    for (let i = 0; i < spots.length; i += 2)
      for (let j = i + apart; j < spots.length; j += 2)
        if (spots.length - j + i > apart)
          assert.ok(
            spots[i].distanceTo(spots[j]) > 3.4,
            `${i / 2} m and ${j / 2} m of ${long} touch`,
          )
  }
})

test('the camera sits behind the seat and looks ahead', () => {
  for (const ride of RIDES) {
    const seat = { group: 0, row: 0, side: 0 } as const
    const { eye, look, up } = viewOf({ ride, seat }, NOW, 0, 0)
    const { at } = ride.frame(seat, NOW, newFrame())
    assert.ok(eye.distanceTo(at) < 5)
    assert.ok(look.distanceTo(eye) > 5)
    assert.ok(Math.abs(up.length() - 1) < 1e-6)
  }
})
