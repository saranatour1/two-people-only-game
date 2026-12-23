import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHIFTS } from './catalog.ts'
import { JOBS, WAIT_MS, durationOf } from './offices.ts'

const perMinute = (pay: number, ms: number) => pay / (ms / 60_000)

test('nobody is stuck at work for long', () => {
  for (const { durationMs } of SHIFTS) assert.ok(durationMs <= 20 * 60_000)
})

test('a longer shift pays more, also per minute', () => {
  SHIFTS.slice(1).forEach(({ pay, durationMs }, index) => {
    const shorter = SHIFTS[index]
    assert.ok(durationMs > shorter.durationMs)
    assert.ok(
      perMinute(pay, durationMs) > perMinute(shorter.pay, shorter.durationMs),
    )
  })
})

test('a job from the office is worth the wait for your number', () => {
  const [flyers] = SHIFTS
  for (const job of JOBS)
    assert.ok(
      perMinute(job.pay, durationOf(job) + WAIT_MS) >
        perMinute(flyers.pay, flyers.durationMs),
    )
})
