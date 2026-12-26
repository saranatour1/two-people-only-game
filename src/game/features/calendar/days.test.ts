import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_DAY, GAME_HOUR } from '../../../../convex/lib/clock.ts'
import { isSunday as isSundayAt } from '../../../../convex/lib/hours.ts'
import {
  dayAt,
  daysOf,
  isFriday,
  isSunday,
  notesFrom,
  notesOn,
  weeksOf,
} from './days.ts'

const NOON = 9_000 * GAME_DAY + 12 * GAME_HOUR
const at = (days: number) => NOON + days * GAME_DAY

test('a day in the game is one on the calendar, with the same Sundays', () => {
  for (let day = 0; day < 40; day++) {
    assert.notEqual(dayAt(at(day)), dayAt(at(day + 1)))
    assert.equal(isSunday(dayAt(at(day))), isSundayAt(at(day)))
  }
})

test('months have all of their days, also after December', () => {
  assert.equal(daysOf('2653-02').length, 28)
  assert.equal(daysOf('2652-02').at(-1), '2652-02-29')
  assert.equal(daysOf('2653-12', 1)[0], '2654-01-01')
  assert.equal(weeksOf('2026-11'), 6)
  assert.equal(weeksOf('2026-12'), 5)
  assert.equal(weeksOf('2027-02'), 4)
})

test('what comes up is on its day, and what is late is on today', () => {
  const none = { tax: null, papers: {} }
  assert.equal(notesFrom(none, NOON).size, 0)
  const soon = notesFrom({ ...none, tax: { what: 'form', at: at(1) } }, NOON)
  assert.deepEqual([...soon], [[dayAt(at(1)), ['Tax return due']]])
  const late = notesFrom({ ...none, tax: { what: 'bill', at: at(-3) } }, NOON)
  assert.deepEqual([...late], [[dayAt(NOON), ['Tax bill due']]])
})

test('benefits arrive every day until they end', () => {
  const paper = {
    state: 'granted' as const,
    by: 'someone' as never,
    answerAt: at(-1),
    nextAt: at(-1),
    endsAt: at(3),
  }
  const notes = notesFrom({ tax: null, papers: { wohngeld: paper } }, NOON)
  assert.deepEqual(
    [...notes],
    [
      [dayAt(at(0)), ['Wohngeld to collect']],
      [dayAt(at(1)), ['Wohngeld arrives']],
      [dayAt(at(2)), ['Wohngeld arrives']],
      [dayAt(at(3)), ['Wohngeld ends, apply again']],
    ],
  )
})

test('every Sunday says that the shops are closed, after what matters more', () => {
  const sunday = daysOf('2653-10').find(isSunday)!
  assert.deepEqual(notesOn(new Map([[sunday, ['Tax bill due']]]), sunday), [
    'Tax bill due',
    'Shops and offices closed',
  ])
})

test('every Friday says when the beer starts', () => {
  const friday = daysOf('2653-10').find(isFriday)!
  assert.deepEqual(notesOn(new Map(), friday), ['Friday beer at 18:00'])
})
