import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  TRICKS,
  TRICK_IDS,
  cutShort,
  flies,
  isOver,
  poseOf,
  trickOf,
} from './tricks.ts'
import type { TrickId } from './tricks.ts'

const at = (id: TrickId, time: number) => ({ id, count: 1, time })

test('every trick starts and ends with both wheels on the ground', () => {
  for (const id of TRICK_IDS)
    for (const time of [0, TRICKS[id].seconds]) {
      const { up, nose, yaw, hands } = poseOf(at(id, time))
      const turned = Math.abs(Math.sin(yaw / 2))
      assert.ok(up + Math.abs(nose) + turned + hands < 1e-6, `${id} at ${time}`)
    }
})

test('no trick jumps from one moment to the next', () => {
  for (const id of TRICK_IDS)
    for (let time = 0; time < TRICKS[id].seconds; time += 0.01) {
      const [now, next] = [time, time + 0.01].map((when) =>
        poseOf(at(id, when)),
      )
      assert.ok(now.up >= 0, id)
      assert.ok(Math.abs(next.up - now.up) < 0.08, id)
      assert.ok(Math.abs(next.nose - now.nose) < 0.08, id)
      const turned = Math.abs(Math.sin((next.yaw - now.yaw) / 2))
      assert.ok(turned < 0.08, id)
    }
})

test('only what stays on the ground can be cut short', () => {
  for (const id of TRICK_IDS) {
    const trick = at(id, 0.1)
    const before = poseOf(trick)
    cutShort(trick)
    const after = poseOf(trick)
    assert.ok(Math.abs(after.nose - before.nose) < 0.05, id)
    assert.ok(Math.abs(after.hands - before.hands) < 1e-6, id)
    assert.equal(trick.time === 0.1, flies(id))
    assert.ok(!isOver(trick))
  }
})

test('the move of a rider says which trick it is', () => {
  assert.equal(trickOf('bike+wheelie'), 'wheelie')
  assert.equal(trickOf('e-scooter+hop'), 'hop')
  for (const move of [undefined, 'bike', 'bike+toString', 'sit'])
    assert.equal(trickOf(move), null)
})
