import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  AT_LINE_M,
  FASTEST_LAP_MS,
  LINE,
} from '../../../../convex/lib/racing.ts'
import { HALF_CAR, parked, touches } from '../../outdoors/obstacles.ts'
import { WALKING_LIMITS } from '../../outdoors/places.ts'
import { contains, loadTown } from '../../outdoors/town.ts'
import { drive, fromCar } from '../driving/drive.ts'
import { ROUTES, whereabouts } from '../people/routes.ts'
import {
  ARRIVAL,
  BLOCKS,
  COURSE,
  GRID,
  LOT,
  SIDES,
  arrowsFrom,
  backOnRoad,
  drove,
  isAheadOf,
  newLap,
  sawDrive,
} from './course.ts'
import { RACE_SPEEDS } from './speeds.ts'

const RAW = readFileSync('src/assets/soltau/town.json', 'utf8')
globalThis.fetch = async () => new Response(RAW)
const town = await loadTown()
type At = { x: number; z: number }
const toCourse = (at: At) =>
  Math.min(...COURSE.map(({ x, z }) => Math.hypot(at.x - x, at.z - z)))
const cars = parked(town.cars).filter((car) => toCourse(car) < 40)
const posts = [
  ...Array.from({ length: town.trees.length / 4 }, (_, i) => ({
    x: town.trees[i * 4] / 10,
    z: town.trees[i * 4 + 1] / 10,
    room: 0.6,
  })),
  ...(town.props.street_lamp ?? []).map(([x, z]) => ({ x, z, room: 0.45 })),
  ...(town.props.waste_basket ?? []).map(([x, z]) => ({ x, z, room: 0.5 })),
].filter((at) => toCourse(at) < 40)
const blocked = (x: number, z: number) =>
  town.inBuilding(x, z) !== undefined ||
  town.water.some((ring) => contains(ring, x, z)) ||
  cars.some((car) => touches(car, { x, z }, 0.3)) ||
  posts.some((post) => Math.hypot(post.x - x, post.z - z) < post.room) ||
  BLOCKS.some(
    (block) =>
      Math.abs(block.x - x) < block.w / 2 + 0.26 &&
      Math.abs(block.z - z) < block.d / 2 + 0.26,
  )

function lapFrom(side: (typeof SIDES)[number]) {
  const car = { ...GRID[side], speed: 0, steer: 0 }
  const lap = newLap()
  let [seconds, knocks, furthest] = [0, 0, 0]
  const frame = 1 / 60
  while (!lap.isOver && seconds < 200) {
    const ahead = [0, 1, 2, 3].map((i) => COURSE[lap.passed + i] ?? LINE)
    const goal = Math.atan2(ahead[0].x - car.x, ahead[0].z - car.z)
    const off = Math.atan2(Math.sin(car.turn - goal), Math.cos(car.turn - goal))
    const bend = ahead.slice(1).reduce((sum, to, i) => {
      const [from, before] = [ahead[i], ahead[i - 1] ?? car]
      const [one, other] = [
        Math.atan2(from.x - before.x, from.z - before.z),
        Math.atan2(to.x - from.x, to.z - from.z),
      ]
      return (
        sum + Math.abs(Math.atan2(Math.sin(other - one), Math.cos(other - one)))
      )
    }, Math.abs(off))
    const pace = Math.max(6, RACE_SPEEDS.street * (1 - bend * 0.75))
    const hard = drive(
      car,
      {
        gas: car.speed < pace ? 1 : car.speed > pace + 1.5 ? -1 : 0,
        wheel: Math.max(-1, Math.min(1, off * 6)),
      },
      { limit: RACE_SPEEDS.street, stop: false, blocked },
      frame,
    )
    if (hard > 1) knocks++
    drove(lap, car)
    furthest = Math.max(furthest, toCourse(car))
    seconds += frame
  }
  return { seconds, knocks, furthest, lap, car }
}

for (const side of SIDES)
  test(`the ${side} car gets around without hitting anything`, () => {
    const { seconds, knocks, furthest, lap, car } = lapFrom(side)
    assert.ok(lap.isOver, `stuck at ${lap.passed}, ${car.x}, ${car.z}`)
    assert.equal(knocks, 0)
    assert.ok(furthest < 12, `${furthest}`)
    assert.ok(seconds > FASTEST_LAP_MS / 1000 + 5, `${seconds}`)
    assert.ok(seconds < 110, `${seconds}`)
  })

test('nobody can drive a lap faster than the server believes', () => {
  const metres = COURSE.reduce((sum, { x, z }, index) => {
    const from = COURSE[index - 1] ?? LINE
    return sum + Math.hypot(x - from.x, z - from.z)
  }, 0)
  assert.ok(metres / RACE_SPEEDS.street > FASTEST_LAP_MS / 1000)
})

test('the course stays where the game lets you go', () => {
  const { minX, maxX, minZ, maxZ } = WALKING_LIMITS
  for (const { x, z } of COURSE)
    assert.ok(x > minX + 5 && x < maxX - 5 && z > minZ + 5 && z < maxZ - 5)
})

test('both cars have room at the start, beside the road and at the line', () => {
  for (const pose of [...Object.values(GRID), ...Object.values(LOT)]) {
    for (let left = -HALF_CAR.wide; left <= HALF_CAR.wide; left += 0.2)
      for (let ahead = -HALF_CAR.long; ahead <= HALF_CAR.long; ahead += 0.2) {
        const { x, z } = fromCar(pose, left, ahead)
        assert.ok(!blocked(x, z), `${x}, ${z}`)
      }
    assert.ok(Math.hypot(pose.x - LINE.x, pose.z - LINE.z) < AT_LINE_M)
  }
  assert.ok(!blocked(ARRIVAL.x, ARRIVAL.z))
  for (const car of Object.values(LOT))
    assert.ok(!touches({ ...car, ...HALF_CAR }, ARRIVAL, 0.3))
})

test('no townsperson walks across the course', () => {
  for (const id of Object.keys(ROUTES))
    for (let s = 0; s < 1_000; s += 1) {
      const at = whereabouts(id, 1_798_000_000 + s)
      if (at) assert.ok(toCourse(at) > 9, `${id} at ${at.x}, ${at.z}`)
    }
})

test('a shortcut does not count', () => {
  const lap = newLap()
  drove(lap, COURSE[0])
  drove(lap, COURSE[40])
  drove(lap, { x: LINE.x, z: LINE.z + 1 })
  assert.equal(lap.passed, 1)
  assert.equal(lap.isOver, false)
})

test('missing a part of the drive of your partner does not leave them behind', () => {
  const lap = newLap()
  sawDrive(lap, COURSE[0])
  sawDrive(lap, COURSE[9])
  assert.equal(lap.passed, 10)
  sawDrive(lap, COURSE[40])
  assert.equal(lap.passed, 10)
})

test('arrows point along the course, and the last one to the line', () => {
  const [first] = arrowsFrom(newLap(), 5)
  assert.ok(Math.cos(first.turn - LINE.turn) > 0.95)
  const last = arrowsFrom({ passed: COURSE.length - 1, isOver: false }, 5)
  assert.equal(last.length, 1)
  assert.ok(Math.cos(last[0].turn - LINE.turn) > 0.95)
})

test('back on the road means where you last were, looking ahead', () => {
  const { x, z, turn } = backOnRoad({ passed: 10, isOver: false })
  assert.deepEqual({ x, z }, COURSE[9])
  const to = Math.atan2(COURSE[10].x - x, COURSE[10].z - z)
  assert.ok(Math.abs(turn - to) < 1e-9)
})

test('whoever is further along the course is ahead', () => {
  const at = (passed: number, metres = 0) => ({
    passed,
    isOver: false,
    at: { x: COURSE[passed].x, z: COURSE[passed].z + metres },
  })
  assert.ok(isAheadOf(at(5), at(4)))
  assert.ok(!isAheadOf(at(5, 3), at(5)))
  assert.ok(isAheadOf({ ...at(2), isOver: true }, at(60)))
})

type Driven = At & { turn: number; speed: number; steer: number }
const stopsAt = (you: Driven, other: At & { turn: number }) => {
  const body = { ...other, ...HALF_CAR }
  return (x: number, z: number) =>
    touches(body, { x, z }, 0.3) && !touches(body, you, 0.3)
}
const steps = (seconds: number) => Array.from({ length: seconds * 60 })

test('two race cars leave the grid without touching each other', () => {
  for (const [you, other] of [
    ['red', 'blue'],
    ['blue', 'red'],
  ] as const) {
    const car = { ...GRID[you], speed: 0, steer: 0 }
    for (const _ of steps(3)) {
      const hard = drive(
        car,
        { gas: 1, wheel: 0 },
        {
          limit: RACE_SPEEDS.street,
          stop: false,
          blocked: stopsAt(car, GRID[other]),
        },
        1 / 60,
      )
      assert.equal(hard, 0)
    }
    assert.ok(car.speed > 5)
  }
})

test('a race car runs into the one in front, also when it is seen late', () => {
  const LATE_FRAMES = 9
  const front: Driven = { x: 0, z: 12, turn: 0, speed: 0, steer: 0 }
  const back: Driven = { x: 0.4, z: 0, turn: 0, speed: 20, steer: 0 }
  const [frontWas, backWas] = [[{ ...front }], [{ ...back }]]
  let hardest = 0
  for (const _ of steps(8)) {
    const seenFront = frontWas.at(-LATE_FRAMES) ?? frontWas[0]
    const seenBack = backWas.at(-LATE_FRAMES) ?? backWas[0]
    const go = (car: Driven, limit: number, seen: Driven) =>
      drive(
        car,
        { gas: 1, wheel: 0 },
        { limit, stop: false, blocked: stopsAt(car, seen) },
        1 / 60,
      )
    go(front, 10, seenBack)
    hardest = Math.max(hardest, go(back, 25, seenFront))
    frontWas.push({ ...front })
    backWas.push({ ...back })
    if (Math.abs(front.x - back.x) < HALF_CAR.wide)
      assert.ok(front.z - back.z > HALF_CAR.long)
  }
  assert.ok(hardest > 3)
  assert.ok(front.z > 40, 'the car in front is not held up')
})
