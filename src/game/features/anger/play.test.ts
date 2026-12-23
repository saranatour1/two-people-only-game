import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GRUDGES } from '../../../../convex/lib/anger.ts'
import type { GrudgeKind } from '../../../../convex/lib/anger.ts'
import { bodyAt, lineAt } from './play.ts'
import type { Play } from './play.ts'
import { playAbout } from './plays.ts'

const CAST = { you: 'Anna', them: 'Ben', pet: 'Miso', species: 'cat' }
const KINDS = Object.keys(GRUDGES) as Array<GrudgeKind>
const WALK: Play = {
  seconds: 10,
  set: [],
  starts: { you: { x: 0, z: 0, turn: 0 } },
  cues: [
    { at: 1, who: 'you', to: [3, 0], turn: 2 },
    { at: 4, who: 'you', move: 'wave' },
  ],
  lines: [{ at: 2, text: 'Hello' }],
}

test('an actor walks to the mark, and then turns and waves', () => {
  assert.deepEqual(bodyAt(WALK, 'you', 0)?.x, 0)
  const going = bodyAt(WALK, 'you', 2)!
  assert.equal(going.x, 1.5)
  assert.ok(going.speed > 0)
  assert.equal(going.turn, Math.PI / 2)
  const there = bodyAt(WALK, 'you', 5)!
  assert.deepEqual([there.x, there.speed, there.turn], [3, 0, 2])
  assert.equal(there.doing?.id, 'wave')
})

test('someone who is not in the play is not on stage', () => {
  assert.equal(bodyAt(WALK, 'pet', 3), null)
})

test('a line stays until the next one', () => {
  assert.equal(lineAt(WALK, 1), null)
  assert.equal(lineAt(WALK, 9), 'Hello')
})

for (const kind of KINDS)
  test(`the play about "${kind}" runs in order and ends in time`, () => {
    const play = playAbout({ kind, itemId: 'castle' }, CAST)
    for (const list of [play.cues, play.lines]) {
      const times = list.map(({ at }) => at)
      assert.deepEqual(
        times,
        [...times].sort((a, b) => a - b),
      )
      assert.ok(times.at(-1)! < play.seconds - 1)
    }
    // Both of them are in it, and nobody runs off a mark halfway.
    for (const who of ['you', 'them'] as const)
      assert.equal(bodyAt(play, who, play.seconds)?.speed, 0)
    assert.ok(play.lines.every(({ text }) => !text.includes('undefined')))
  })
