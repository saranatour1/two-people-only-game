import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  SPEED_CHANGE_RATE,
  INDOORS,
  advance,
  newMover,
} from './features/moves/movement.ts'
import {
  STEP_TRUSTED_FOR_MS,
  carryOn,
  newFollower,
  newTeller,
} from './steps.ts'
import type { Aim, Audience, Spot, Step } from './steps.ts'

const here: Spot = { place: 'flat', x: 0, z: 0, turn: 0, carrying: null }
const still = (at: number) => ({ at, x: 0, z: 0, turn: 0 })

function walk(
  keys: ReadonlyArray<[seconds: number, way: number | null]>,
  { audience = 'close' as Audience, frameMs = 16 } = {},
) {
  const mover = newMover()
  const teller = newTeller()
  const was: Array<{ at: number; spot: Spot }> = []
  const told: Array<Step> = []
  let spot = here
  let at = 0
  for (const [seconds, way] of keys)
    for (const end = at + seconds * 1_000; at < end; at += frameMs) {
      const wanted =
        way === null ? null : { x: Math.sin(way), z: Math.cos(way) }
      const went = advance(mover, wanted, INDOORS, frameMs / 1_000)
      const goal = went.goal!
      const ahead = (mover.speed - goal) / SPEED_CHANGE_RATE
      const aim: Aim | null = went.distance
        ? {
            x: went.way.x * goal,
            z: went.way.z * goal,
            ahead: { x: went.way.x * ahead, z: went.way.z * ahead },
          }
        : null
      spot = {
        ...spot,
        x: spot.x + went.way.x * went.distance,
        z: spot.z + went.way.z * went.distance,
        turn: went.turn ?? spot.turn,
      }
      was.push({ at, spot })
      const step = teller.look(spot, at, { audience, aim })
      if (step) told.push(step)
    }
  return { was, told, teller }
}

test('says one thing for each key, however fast the pictures come', () => {
  for (const frameMs of [4, 8, 16, 33]) {
    const { told } = walk(
      [
        [0.5, null],
        [1, 0],
        [1, Math.PI / 2],
        [2, null],
        [1, 3],
        [3, null],
      ],
      { frameMs },
    )
    assert.equal(told.length, 6, `${told.length} at ${frameMs} ms`)
  }
})

test('goes on by itself, and says so now and then', () => {
  const { told } = walk([[12, 0]])
  assert.ok(told.length <= 10, `${told.length}`)
})

test('says nothing about the way while nobody is there, until somebody is', () => {
  const zigzag = Array.from(
    { length: 40 },
    (_, i) => [0.25, i % 2 ? 0 : 1.5] as [number, number],
  )
  const { told, was, teller } = walk([...zigzag, [2, null]], {
    audience: 'alone',
  })
  assert.equal(told.length, 1)
  const end = was.at(-1)!
  const step = teller.look(end.spot, end.at + 16, { audience: 'close' })
  assert.deepEqual(step?.going, still(end.at + 16))
  assert.ok(
    Math.hypot(step.spot.x - end.spot.x, step.spot.z - end.spot.z) < 0.02,
  )
})

test('says little to a partner who is somewhere else, and about where you are', () => {
  const zigzag = Array.from(
    { length: 40 },
    (_, i) => [0.25, i % 2 ? 0 : 1.5] as [number, number],
  )
  const { told, was } = walk([...zigzag, [5, null]], { audience: 'apart' })
  assert.ok(told.length <= 6, `${told.length}`)
  const seen = carryOn(told.at(-1)!, was.at(-1)!.at)
  const end = was.at(-1)!.spot
  assert.ok(Math.hypot(seen.x - end.x, seen.z - end.z) <= 2)
})

test('with the relay, the server still hears where you stop', () => {
  const { told, was } = walk(
    [
      [3, 0],
      [1, 1.5],
      [2, null],
    ],
    { audience: 'relayed' },
  )
  assert.ok(told.length <= 5, `${told.length}`)
  const [last, end] = [told.at(-1)!.spot, was.at(-1)!.spot]
  assert.ok(Math.hypot(last.x - end.x, last.z - end.z) <= 0.3)
})

test('tells doors, gestures and full hands at once, seen or not', () => {
  for (const audience of [
    'close',
    'passing',
    'led',
    'apart',
    'alone',
  ] as const) {
    const teller = newTeller()
    let at = 0
    const look = (more: Partial<Spot>) =>
      teller.look({ ...here, ...more }, ++at, { audience })
    assert.ok(look({}))
    assert.equal(look({}), null)
    assert.ok(look({ place: 'stairs' }))
    assert.ok(look({ carrying: 'box' }))
    assert.ok(look({ carrying: 'box', gesture: { id: 'wave', count: 1 } }))
    assert.ok(look({ carrying: 'box', gesture: { id: 'wave', count: 2 } }))
  }
})

test('says exactly where you are when it matters, but not twice', () => {
  const teller = newTeller()
  const asked = { audience: 'apart', isAsked: true }
  assert.ok(teller.look(here, 0, asked))
  assert.equal(
    teller.look({ ...here, x: 0.03 }, 500, { audience: 'apart' }),
    null,
  )
  assert.equal(teller.look({ ...here, x: 0.03 }, 516, asked)?.spot.x, 0.03)
  assert.equal(teller.look({ ...here, x: 0.03 }, 532, asked), null)
})

test('nobody walks on while the picture stands still', () => {
  const teller = newTeller()
  const aim = { x: 0, z: 2.3, ahead: { x: 0, z: 0 } }
  for (let at = 0; at <= 160; at += 16)
    teller.look({ ...here, z: at * 0.0023 }, at, { audience: 'close', aim })
  let last: Step | null = null
  for (let at = 176; at <= 400; at += 16)
    last =
      teller.look({ ...here, z: 0.368 }, at, { audience: 'close', aim }) ?? last
  assert.equal(last?.going.z, 0)
})

test('goes round a bend', () => {
  const going = { at: 0, x: 0, z: 2, turn: 1 }
  const spot = carryOn({ spot: here, going }, 1_000)
  assert.ok(Math.abs(spot.x - 2 * (1 - Math.cos(1))) < 0.1, `${spot.x}`)
  assert.ok(Math.abs(spot.z - 2 * Math.sin(1)) < 0.1, `${spot.z}`)
  assert.equal(spot.turn, 1)
})

test('does not walk on for ever when the line is lost', () => {
  const step = { spot: here, going: { at: 0, x: 0, z: 2, turn: 0 } }
  assert.equal(carryOn(step, 60_000).z, (2 * STEP_TRUSTED_FOR_MS) / 1_000)
})

function watch(told: ReadonlyArray<Step>, until: number, ahead = 0) {
  const follower = newFollower()
  const line = told.map((step, i) => ({
    step,
    at: step.going.at + 40 + ((i * 17) % 31),
  }))
  const seen: Array<{ at: number; spot: Spot }> = []
  for (let at = 0; at < until; at += 16) {
    while (line[0]?.at <= at) follower.hear(line.shift()!.step, at + ahead)
    const spot = follower.at(at + ahead)
    if (spot) seen.push({ at, spot })
  }
  return seen
}

test('they see the same walk about a tenth of a second later', () => {
  const { was, told } = walk([
    [0.5, null],
    [1.2, 0],
    [0.8, 1.6],
    [0.3, 3],
    [0.7, null],
    [1.5, 4.5],
    [2, null],
  ])
  for (const ahead of [0, 3_600_000, -5_000]) {
    const seen = watch(told, was.at(-1)!.at, ahead)
    for (const [i, { at, spot }] of seen.entries()) {
      const then = was.find((one) => one.at >= at - 95)!.spot
      const off = Math.hypot(spot.x - then.x, spot.z - then.z)
      assert.ok(off < 0.2, `${off} m off at ${at}`)
      const before = seen[i - 1]?.spot ?? spot
      const metres = Math.hypot(spot.x - before.x, spot.z - before.z)
      assert.ok(metres < 0.08, `${metres} m in one picture at ${at}`)
    }
    const [end, last] = [was.at(-1)!.spot, seen.at(-1)!.spot]
    assert.ok(Math.hypot(end.x - last.x, end.z - last.z) < 0.04)
  }
})

test('does not glide through a door, or into bed', () => {
  const follower = newFollower()
  follower.hear({ spot: here, going: still(0) }, 50)
  const street = { ...here, place: 'town', x: 2 } as const
  follower.hear({ spot: street, going: still(1_000) }, 1_050)
  assert.deepEqual(follower.at(1_110), street)
  const bed = { ...street, x: 9 }
  follower.hear({ spot: bed, going: still(2_000) }, 2_050)
  assert.deepEqual(follower.at(2_110), bed)
})

test('a broken position is neither sent nor believed', () => {
  const broken = { ...here, x: NaN }
  assert.equal(newTeller().look(broken, 0, { audience: 'close' }), null)
  const follower = newFollower()
  follower.hear({ spot: broken, going: still(0) }, 100)
  assert.equal(follower.at(200), null)
  follower.hear({ spot: here, going: still(1_000) }, 1_100)
  follower.hear({ spot: broken, going: still(2_000) }, 2_100)
  assert.equal(follower.at(2_200)?.x, 0)
})

test('the partner stays somewhere while the window is covered', () => {
  const follower = newFollower()
  follower.hear({ spot: here, going: { ...still(0), x: 1 } }, 100)
  const minute = 60_000
  follower.hear(
    { spot: { ...here, x: 1 }, going: { ...still(minute), x: 1 } },
    minute + 100,
  )
  const seen = follower.at(200)
  assert.ok(seen && [seen.x, seen.z, seen.turn].every(Number.isFinite))
})
