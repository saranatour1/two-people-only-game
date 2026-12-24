import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HABITS, nightEnds } from '../../../../convex/lib/sleepwalk.ts'
import type { HabitId } from '../../../../convex/lib/sleepwalk'
import { isFree } from '../../world/path.ts'
import { FLOOR, routeOf, stepAt } from './route.ts'

const at = 1_800_000_000_000
/** Every choice of jobs that somebody can get up for. */
const NIGHTS = Array.from({ length: 7 }, (_, bits) => ({
  at,
  jobs: HABITS.filter((_, index) => (bits + 1) & (1 << index)).map(
    ({ id }): HabitId => id,
  ),
}))

test('there is time for every job, and they are in bed before it is over', () => {
  for (const night of NIGHTS) {
    const route = routeOf(night)
    route.forEach((leg, index) => {
      const before = route[index - 1]
      if (!before) return
      // At least two seconds for whatever they do, so that it can be seen.
      const least = !leg.does ? 0 : leg.does === 'bend' ? 1_400 : 2_000
      assert.ok(
        leg.at - before.at >= least,
        `${night.jobs} ${leg.does} ${leg.at - before.at}`,
      )
    })
    assert.ok(route.at(-1)!.at <= nightEnds(night), `${night.jobs}`)
  }
})

test('nobody walks through the furniture', () => {
  for (const night of NIGHTS)
    for (let now = at; now < nightEnds(night); now += 100) {
      const step = stepAt(night, now)
      if (step) assert.ok(isFree(FLOOR, step, 0.24), `${step.x} ${step.z}`)
    }
})

test('they go out with the trash and come back without it', () => {
  const steps = Array.from({ length: 480 }, (_, i) =>
    stepAt({ at, jobs: ['trash'] }, at + i * 100),
  )
  const out = steps.findIndex((step) => step?.isOut)
  assert.ok(steps[out - 1]?.carries)
  assert.ok(steps.slice(out).every((step) => !step?.carries))
  assert.equal(steps.at(-1), null)
})

test('nothing is walked before the night begins, or without one', () => {
  assert.equal(stepAt(undefined, at), null)
  assert.equal(stepAt({ at, jobs: ['dishes'] }, at - 1), null)
})
