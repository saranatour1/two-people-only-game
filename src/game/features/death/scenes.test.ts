import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Cause } from '../../../../convex/lib/death.ts'
import { bodyAt, lineAt } from '../anger/play.ts'
import { sceneOf } from './scenes.ts'

const CAUSES: ReadonlyArray<Cause> = [
  'salad',
  'train',
  'sleepless',
  'scratch',
  'worn',
]
const names = { them: 'Anna', you: 'Ben' }

test('both fall over before the end, whoever caused it first', () => {
  for (const cause of CAUSES) {
    const { falls, seconds } = sceneOf(cause, names)
    assert.ok(falls.them < falls.you, cause)
    assert.ok(falls.you + 2 < seconds, cause)
  }
})

test('nobody walks through anybody else', () => {
  for (const cause of CAUSES) {
    const scene = sceneOf(cause, names)
    for (let time = 0; time < scene.seconds; time += 0.1) {
      const [one, other] = [
        bodyAt(scene, 'them', time)!,
        bodyAt(scene, 'you', time)!,
      ]
      assert.ok(
        Math.hypot(one.x - other.x, one.z - other.z) > 0.7,
        `${cause} at ${time}`,
      )
    }
  }
})

test('the train finds both of them on the rails', () => {
  const scene = sceneOf('train', names)
  assert.ok(Math.abs(bodyAt(scene, 'them', scene.train!)!.z + 0.4) < 0.1)
  assert.ok(Math.abs(bodyAt(scene, 'you', scene.train!)!.z + 0.4) < 0.1)
})

test('the pet leaves the bathtub before anybody falls over', () => {
  const { leaps, falls } = sceneOf('scratch', names)
  assert.ok(leaps! < falls.them)
})

test('someone who lives alone dies alone, and nobody else is mentioned', () => {
  for (const cause of CAUSES) {
    const scene = sceneOf(cause, { them: 'Anna', you: null })
    assert.equal(bodyAt(scene, 'you', 1), null)
    for (const { text } of scene.lines) assert.ok(!text.includes('\0'))
    assert.ok(lineAt(scene, scene.seconds))
  }
})
