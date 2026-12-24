import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INDOORS, OUTDOORS } from '../moves/movement.ts'
import { balance } from './stool.ts'

/** Goes on like this for some seconds, and says how the plate is. */
function carry(speed: number, seconds: number, doing: 'jump' | null = null) {
  let ran = 0
  for (let at = 0; at < seconds; at += 0.1) {
    const next = balance(ran, { speed, doing: doing && { id: doing } }, 0.1)
    if (next.plate === 'falls') return 'falls'
    ran = next.ran
  }
  return balance(ran, { speed, doing: null }, 0).plate
}

test('walking never breaks a cookie, indoors or outdoors', () => {
  assert.equal(carry(INDOORS.walk, 60), 'fine')
  assert.equal(carry(OUTDOORS.walk, 60), 'fine')
})

test('running warns you first, and then it is too late', () => {
  assert.equal(carry(INDOORS.run, 0.6), 'slides')
  assert.equal(carry(INDOORS.run, 3), 'falls')
  assert.equal(carry(OUTDOORS.run, 3), 'falls')
})

test('nobody jumps with a plate', () => {
  assert.equal(carry(0, 0.1, 'jump'), 'falls')
})
