import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STATION, TRACKS } from './layout.ts'
import {
  ROUND_MS,
  ROWS,
  TRAIN_STOPS_AT_M,
  frameAt,
  seatOf,
  seatedAt,
  spotOf,
  track,
  trainAt,
  waitingTrain,
  waitsMs,
} from './track.ts'
import type { TrainId } from './track.ts'

const NOW = 1_800_000_000_000

test('it ends where it began, and stays behind its fence', () => {
  const { long } = track()
  assert.ok(frameAt(0).at.distanceTo(frameAt(long - 0.01).at) < 0.2)
  for (let s = 0; s < long; s += 1) {
    const { x, y, z } = frameAt(s).at
    assert.ok(y > 0.3)
    assert.ok(x > TRACKS.minX && x < TRACKS.maxX, `at ${s}`)
    assert.ok(z > TRACKS.minZ && z < TRACKS.maxZ, `at ${s}`)
  }
})

test('the train goes on without a jump', () => {
  let before = trainAt(0, NOW)
  for (let ms = 20; ms <= ROUND_MS; ms += 20) {
    const now = trainAt(0, NOW + ms)
    const gone = (now.metres - before.metres + track().long) % track().long
    assert.ok(gone < 0.7, `${gone} m at ${ms}`)
    before = now
  }
})

test('there is time to get on, and never two trains in the station', () => {
  assert.ok(waitsMs() > 15_000 && waitsMs() < ROUND_MS / 2)
  for (let ms = 0; ms < ROUND_MS; ms += 250) {
    const isIn = [0, 1].map((id) => trainAt(id as TrainId, NOW + ms).isIn)
    assert.ok(!(isIn[0] && isIn[1]))
    const waits = waitingTrain(NOW + ms)
    if (waits !== null)
      assert.equal(trainAt(waits, NOW + ms).metres, TRAIN_STOPS_AT_M)
  }
})

test('when it says that it is back, it is', () => {
  for (const id of [0, 1] as const)
    for (let ms = 0; ms < ROUND_MS; ms += 3_333) {
      const { back, leaves } = trainAt(id, NOW + ms)
      assert.ok(trainAt(id, back + 5).isIn)
      assert.equal(trainAt(id, leaves + 50).isIn, false)
    }
})

test('where somebody stands says which seat is theirs', () => {
  for (const train of [0, 1] as const)
    for (const side of [0, 1] as const)
      for (let row = 0; row < ROWS; row++) {
        const seat = { train, row, side }
        const { x, z } = spotOf(seat)
        assert.deepEqual(seatOf({ x, z }), seat)
        // As the network sends it.
        assert.deepEqual(
          seatOf({
            x: Math.round(x * 100) / 100,
            z: Math.round(z * 100) / 100,
          }),
          seat,
        )
        assert.ok(Math.abs(z - STATION.z) < STATION.d / 2)
      }
})

test('two people in a row sit side by side the whole way', () => {
  const [left, right] = [0, 1].map((side) =>
    spotOf({ train: 0, row: 2, side: side as 0 | 1 }),
  )
  for (let ms = 0; ms < ROUND_MS; ms += 500) {
    const [a, b] = [seatedAt(left, NOW + ms), seatedAt(right, NOW + ms)]
    const apart = Math.hypot(a.x - b.x, a.floor - b.floor, a.z - b.z)
    assert.ok(Math.abs(apart - 0.72) < 0.01)
  }
})
