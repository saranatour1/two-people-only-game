import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  isClear,
  note,
  placeBeside,
  reachOf,
  setDown,
  standable,
  walkTo,
} from './steer.ts'

/** A house from x 2 to 4, with a way round it at z 5. */
const free = (x: number, z: number) => !(x > 2 && x < 4 && z < 5)
const near = (one: number, other: number) =>
  assert.ok(Math.abs(one - other) < 0.01, `${one} is not ${other}`)

test('a straight way is open or it is not', () => {
  assert.ok(isClear({ x: 0, z: 0 }, { x: 0, z: 9 }, free))
  assert.ok(!isClear({ x: 0, z: 0 }, { x: 6, z: 0 }, free))
  assert.ok(reachOf({ x: 0, z: 0 }, Math.PI / 2, 6, free) <= 2)
  assert.equal(reachOf({ x: 0, z: 0 }, 0, 6, free), 6)
})

test('nobody is put into a wall, and both screens agree', () => {
  const at = standable({ x: 2.5, z: 0 }, free)
  assert.ok(free(at.x, at.z))
  assert.deepEqual(at, standable({ x: 2.5, z: 0 }, free))
})

test('left is left', () => {
  // Looking south, east is to the left.
  const { x, z } = placeBeside({ x: 0, z: 0, turn: 0 }, 1, 2)
  near(x, 1)
  near(z, 2)
})

test('the pet follows round a house and never through it', () => {
  const pet = setDown({ x: 0, z: 0, turn: 0 })
  const way = [
    ...Array.from({ length: 60 }, (_, i) => ({ x: 0, z: i / 10 })),
    ...Array.from({ length: 60 }, (_, i) => ({ x: i / 10, z: 6 })),
    ...Array.from({ length: 60 }, (_, i) => ({ x: 6, z: 6 - i / 10 })),
  ]
  const last = way.at(-1)!
  for (const leader of [...way, ...Array(200).fill(last)]) {
    assert.ok(note(pet, leader))
    walkTo(pet, leader, free, 3, 0.05)
    assert.ok(free(pet.x, pet.z), `${pet.x} ${pet.z}`)
  }
  assert.ok(Math.hypot(pet.x - last.x, pet.z - last.z) < 0.5)
  assert.equal(pet.speed, 0)
})

test('it notices when somebody used the map', () => {
  const pet = setDown({ x: 0, z: 0, turn: 0 })
  assert.ok(note(pet, { x: 0, z: 0 }))
  assert.ok(!note(pet, { x: 90, z: 0 }))
})
