import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HALF_CAR, touches } from '../../outdoors/obstacles.ts'
import { TOP_SPEEDS, drive, fromCar, mustStopFor } from './drive.ts'
import type { Hands, Moving } from './drive.ts'

const FRAME = 1 / 60
const open = () => false
const parked = (): Moving => ({ x: 0, z: 0, turn: 0, speed: 0, steer: 0 })

function go(
  car: Moving,
  hands: Partial<Hands>,
  seconds: number,
  {
    blocked = open,
    limit = TOP_SPEEDS.street,
    stop = false,
    frame = FRAME,
  } = {},
) {
  let hardest = 0
  for (let time = 0; time < seconds; time += frame)
    hardest = Math.max(
      hardest,
      drive(
        car,
        { gas: 0, wheel: 0, ...hands },
        { limit, stop, blocked },
        frame,
      ),
    )
  return hardest
}

test('it drives the way its nose points, up to 50 km/h', () => {
  const car = parked()
  go(car, { gas: 1 }, 10)
  assert.ok(car.z > 60 && Math.abs(car.x) < 0.001)
  assert.ok(car.speed > 13 && car.speed <= TOP_SPEEDS.street)
})

test('steering right goes right, also seen from the seat', () => {
  const car = parked()
  go(car, { gas: 1, wheel: 1 }, 1.5)
  assert.ok(car.x < -0.5 && car.turn < 0)
  const other = parked()
  go(other, { gas: 1, wheel: -1 }, 1.5)
  assert.ok(Math.abs(other.x + car.x) < 1e-9)
})

test('S brakes first and goes backwards after that', () => {
  const car = parked()
  go(car, { gas: 1 }, 4)
  const fast = car.speed
  go(car, { gas: -1 }, fast / 9 - 0.1)
  assert.ok(car.speed > 0)
  go(car, { gas: -1 }, 3)
  assert.ok(car.speed < -2)
})

test('it rolls to a stop, and stays there', () => {
  const car = parked()
  go(car, { gas: 1 }, 2)
  go(car, {}, 12)
  assert.equal(car.speed, 0)
  const { x, z } = car
  go(car, { wheel: 1 }, 2)
  assert.deepEqual([car.x, car.z], [x, z])
})

test('beside the street it gets slow', () => {
  const car = parked()
  go(car, { gas: 1 }, 6)
  go(car, { gas: 1 }, 2.5, { limit: TOP_SPEEDS.beside })
  assert.ok(Math.abs(car.speed - TOP_SPEEDS.beside) < 0.2)
})

test('a wall stops it, however slow the computer is', () => {
  const blocked = (_: number, z: number) => z > 30
  for (const frame of [FRAME, 0.1]) {
    const car = parked()
    const hard = go(car, { gas: 1 }, 6, { blocked, frame })
    assert.ok(hard > 5, `${hard}`)
    assert.ok(fromCar(car, 0, 1.8).z <= 30)
    go(car, { gas: -1 }, 2, { blocked, frame })
    assert.ok(car.z < 27)
  }
})

test('no lamp post is too thin for it', () => {
  const blocked = (x: number, z: number) => Math.hypot(x, z - 20) < 0.45
  const car = { ...parked(), x: 0.3 }
  go(car, { gas: 1 }, 5, { blocked, frame: 0.1 })
  assert.ok(car.z < 19)
})

test('along a wall it slides on instead of getting stuck', () => {
  const blocked = (x: number) => x > 1
  const car = { ...parked(), turn: 0.12 }
  go(car, { gas: 1 }, 6, { blocked })
  assert.ok(car.z > 30, `${car.z}`)
})

test('with no room to turn, it still gets out of a parking space', () => {
  const blocked = (x: number, z: number) => Math.abs(x) > 1 && z < 3
  const car = parked()
  go(car, { gas: 1, wheel: 1 }, 4, { blocked })
  assert.ok(car.z > 3 || car.x < -3, `${car.x}, ${car.z}`)
})

test('it scrapes past the nose of the car beside it', () => {
  for (let turn = 1; turn < 2.2; turn += 0.1)
    for (let z = -1.5; z <= 1.5; z += 0.25) {
      const next = { x: -3.05, z, turn, ...HALF_CAR }
      const blocked = (px: number, pz: number) =>
        touches(next, { x: px, z: pz }, 0.3)
      const car = parked()
      go(car, { gas: 1 }, 4, { blocked })
      assert.ok(car.z > 4, `stuck at ${car.z} with ${turn}, ${z}`)
    }
})

test('steering gets it past a post right in front of it', () => {
  const blocked = (x: number, z: number) => Math.hypot(x, z - 3) < 0.4
  const straight = parked()
  go(straight, { gas: 1 }, 5, { blocked })
  assert.ok(straight.z < 1, `${straight.z}`)
  for (const wheel of [1, -1]) {
    const car = parked()
    go(car, { gas: 1 }, 2, { blocked })
    go(car, { gas: 1, wheel }, 6, { blocked })
    assert.ok(car.x * wheel < -2, `${car.x}, ${car.z}`)
  }
})

test('something that stands on it lets it out', () => {
  const blocked = (x: number, z: number) => Math.hypot(x, z - 1.8) < 0.5
  const car = parked()
  go(car, { gas: -1 }, 3, { blocked })
  assert.ok(car.z < -4)
})

test('it brakes for people ahead, and in time', () => {
  const car = parked()
  go(car, { gas: 1 }, 5)
  const someone = { x: 0.4, z: car.z + 30 }
  for (let time = 0; time < 5; time += FRAME)
    drive(
      car,
      { gas: 1, wheel: 0 },
      {
        limit: TOP_SPEEDS.street,
        stop: mustStopFor(car, [someone], 1),
        blocked: open,
      },
      FRAME,
    )
  assert.equal(car.speed, 0)
  assert.ok(car.z + 2.12 < someone.z - 0.4)
  assert.ok(!mustStopFor(car, [{ x: 3, z: car.z + 4 }], 1))
  assert.ok(!mustStopFor(car, [{ x: 0, z: car.z - 3 }], 1))
  assert.ok(!mustStopFor(car, [{ x: 1.2, z: car.z + 0.1 }], 1))
  assert.ok(mustStopFor(car, [{ x: 0, z: car.z - 3 }], -1))
})

test('the brake stops it, holds it there and lights up', () => {
  const car = parked()
  go(car, { gas: 1 }, 5)
  assert.equal(car.brakes, false)
  go(car, { gas: 1, brake: true }, 0.5)
  assert.ok(car.brakes && car.speed > 0)
  go(car, { gas: -1, brake: true }, 3)
  assert.equal(car.speed, 0)
  go(car, { gas: -1 }, 1)
  assert.ok(car.speed < 0 && !car.brakes)
})
