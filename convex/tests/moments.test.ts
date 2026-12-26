import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHIFTS } from '../lib/catalog.ts'
import {
  MOMENT_EVERY_MS,
  MOMENT_OPEN_MS,
  TIP,
  momentOfAnswer,
  shiftLengthOf,
  momentAt,
} from '../lib/moments.ts'
import { JOBS } from '../lib/offices.ts'

const endsAt = 1_800_000_000_000
const all = (name: string) => {
  const seen = new Map<number, string>()
  for (let at = endsAt - shiftLengthOf({ name }); at < endsAt; at += 1_000) {
    const now = momentAt({ name, endsAt }, at)
    if (now) seen.set(now.number, now.moment.says)
  }
  return [...seen.values()]
}

test('something happens during every shift, and nothing twice in a row', () => {
  for (const { name } of [...SHIFTS, ...JOBS]) {
    const says = all(name)
    assert.ok(says.length > 0, name)
    says.forEach((one, index) => assert.notEqual(one, says[index + 1], name))
  }
})

test('a moment passes, and can be answered once and a little late', () => {
  const shift = { name: 'Café shift', endsAt }
  const opened = endsAt - MOMENT_EVERY_MS
  assert.equal(momentAt(shift, opened)?.number, 0)
  assert.equal(momentAt({ ...shift, answered: 0 }, opened), null)
  assert.equal(momentAt({ ...shift, answered: 1 }, opened)?.number, 0)
  const gone = opened + MOMENT_OPEN_MS + 1_000
  assert.equal(momentAt(shift, gone), null)
  assert.equal(momentOfAnswer(shift, gone)?.number, 0)
  assert.equal(momentAt(shift, endsAt), null)
})

test('nothing happens before the shift has begun', () => {
  const name = 'Hand out flyers'
  const start = endsAt - shiftLengthOf({ name })
  assert.equal(momentAt({ name, endsAt }, start), null)
})

test('tips never pay more than the work itself', () => {
  for (const { name, pay } of SHIFTS)
    assert.ok(all(name).length * TIP < pay / 2, name)
})
