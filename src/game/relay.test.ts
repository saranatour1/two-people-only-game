import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NEEDS_STARTS, STEP_STARTS } from './relay-words.ts'
import { readStep } from './relay.ts'
import { newTeller } from './steps.ts'

const spot = { place: 'flat', x: 1, z: 2, turn: 0, carrying: null } as const
const going = { at: 5, x: 0, z: 0, turn: 0 }

test('a step looks the way the relay lets it through', () => {
  const step = newTeller().look(spot, 0, { audience: 'close' })
  assert.ok(JSON.stringify(step).startsWith(STEP_STARTS))
})

test('reads steps, and nothing else', () => {
  assert.deepEqual(readStep({ spot, going }), { spot, going })
  const gesture = { id: 'wave', count: 2 }
  assert.ok(readStep({ spot: { ...spot, gesture }, going }))
  for (const wrong of [
    null,
    {},
    { spot },
    { spot: { ...spot, x: '1' }, going },
    { spot: { ...spot, z: null }, going },
    { spot: { ...spot, carrying: 3 }, going },
    { spot: { ...spot, gesture: { id: 1, count: 1 } }, going },
    { spot, going: { ...going, at: undefined } },
  ])
    assert.equal(readStep(wrong), null)
})

test('saying that Convex is late starts the way the relay lets it through', () => {
  assert.ok(JSON.stringify({ needs: true }).startsWith(NEEDS_STARTS))
})
