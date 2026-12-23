import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newSeen } from './seen.ts'

const START = { x: 0, z: 0, turn: 0 }
const nobody = () => null

test('a parked car stands where the server says', () => {
  const seen = newSeen(START)
  assert.deepEqual(seen.at(100, nobody), { ...START, speed: 0 })
  seen.park({ x: 5, z: 6, turn: 1 })
  assert.deepEqual(seen.at(116, nobody), { x: 5, z: 6, turn: 1, speed: 0 })
})

/** A drive at 10 m/s from the first second on, as somebody else sees it. */
function follow(where: (now: number) => number, until = 6_000) {
  const seen = newSeen(START)
  const cars = []
  for (let now = 1_000; now < until; now += 16) {
    const z = Math.round(where(now) * 100) / 100
    cars.push({ now, z, car: seen.at(now, () => ({ ...START, z })) })
  }
  return cars
}

test('it is where your partner drives it, at an even speed', () => {
  for (const { now, z, car } of follow((time) => time / 100))
    if (now > 2_500) {
      assert.ok(Math.abs(car.z - z) < 0.05, `${car.z - z}`)
      assert.ok(Math.abs(car.speed - 10) < 0.2, `${car.speed}`)
    }
})

test('news that is a moment late does not make it stop and leap', () => {
  const late = (time: number) =>
    (time > 4_000 && time < 4_120 ? 4_000 : time) / 100
  for (const { now, car } of follow(late))
    if (now > 2_500) assert.ok(car.speed > 6 && car.speed < 13, `${car.speed}`)
})

test('a wall that stops your partner stops it as well', () => {
  const cars = follow((time) => Math.min(time, 4_000) / 100)
  const furthest = Math.max(...cars.map(({ car }) => car.z))
  assert.ok(furthest < 40.5, `${furthest}`)
  assert.ok(Math.abs(cars.at(-1)!.car.z - 40) < 0.01)
  assert.ok(Math.abs(cars.at(-1)!.car.speed) < 0.01)
})

test('everybody in one frame sees it in the same place', () => {
  const seen = newSeen(START)
  let z = 0
  const drives = () => ({ ...START, z: (z += 1) })
  assert.equal(seen.at(50, drives), seen.at(50, drives))
})

test('it stays where it was left until the server knows about it', () => {
  const seen = newSeen(START)
  seen.at(1_000, () => ({ ...START, z: 40 }))
  assert.equal(seen.at(1_016, nobody).z, 40)
  seen.park({ ...START, z: 40.01 })
  assert.equal(seen.at(1_900, nobody).z, 40)
  assert.equal(seen.at(4_000, nobody).z, 40.01)
})

test('put down somewhere else, it does not race there', () => {
  const seen = newSeen(START)
  seen.at(1_000, () => START)
  const car = seen.at(1_016, () => ({ ...START, x: 80, z: 90 }))
  assert.deepEqual(car, { x: 80, z: 90, turn: 0, speed: 0 })
})

test('it turns the short way round', () => {
  const seen = newSeen(START)
  seen.at(1_000, () => ({ ...START, turn: 3.1 }))
  const { turn } = seen.at(1_016, () => ({ ...START, turn: -3.1 }))
  assert.ok(turn > 3.1 && turn < 3.2)
})
