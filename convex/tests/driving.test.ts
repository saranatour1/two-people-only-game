import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAtWheel, isInTown } from '../lib/driving.ts'

const NOW = 1_000_000
const driving = {
  online: true,
  spot: { place: 'town', gesture: { id: 'drive' } },
}

test('whoever drives keeps the wheel for as long as they drive', () => {
  assert.ok(isAtWheel(driving, 0, NOW))
})

test('someone who has just sat down is driving, before their browser says so', () => {
  const walking = { online: true, spot: { place: 'town' } }
  assert.ok(isAtWheel(walking, NOW - 500, NOW))
  assert.ok(!isAtWheel(walking, NOW - 10_000, NOW))
})

test('a driver who closed the game or went home gives the car back', () => {
  assert.ok(!isAtWheel({ ...driving, online: false }, NOW, NOW))
  assert.ok(!isAtWheel({ online: true, spot: { place: 'flat' } }, NOW, NOW))
  assert.ok(!isAtWheel({}, NOW, NOW))
})

test('a car is only parked in town', () => {
  assert.ok(isInTown({ x: 78, z: 107, turn: 1.5 }))
  assert.ok(!isInTown({ x: NaN, z: 0, turn: 0 }))
  assert.ok(!isInTown({ x: 0, z: Infinity, turn: 0 }))
  assert.ok(!isInTown({ x: 0, z: 0, turn: NaN }))
})
