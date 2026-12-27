import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Id } from '../../../../convex/_generated/dataModel'
import {
  COUNTDOWN_MS,
  LAST_ONE_HAS_MS,
  LONGEST_RACE_MS,
} from '../../../../convex/lib/racing.ts'
import type { State } from '../../../../convex/lib/racing.ts'
import { news, phaseOf } from './words.ts'

const [mia, tom] = ['mia', 'tom'] as Array<Id<'users'>>
const STARTS = 1_800_000_000_000
const said = (
  state: State,
  me: Id<'users'>,
  now = STARTS + 70_000,
  tomDrives = false,
) =>
  news(
    state,
    me,
    me === mia
      ? {
          id: tom,
          name: 'Tom',
          colour: tomDrives ? 'blue' : null,
          online: true,
        }
      : { id: mia, name: 'Mia', colour: 'red', online: true },
    'blue',
    now,
  )?.replaceAll('\u00a0', ' ')
const running: State = {
  startsAt: STARTS,
  rounds: { [mia]: {}, [tom]: {} },
  scores: {},
}

test('a race goes from waiting to the countdown, the lap and the end', () => {
  const waiting: State = { rounds: { [mia]: {} }, scores: {} }
  assert.equal(phaseOf(waiting, mia, STARTS), 'waiting')
  assert.equal(phaseOf(waiting, tom, STARTS), 'free')
  assert.equal(phaseOf(running, mia, STARTS - COUNTDOWN_MS), 'countdown')
  assert.equal(phaseOf(running, mia, STARTS), 'racing')
  assert.equal(phaseOf(running, mia, STARTS + LONGEST_RACE_MS), 'over')
})

test('whoever waits hears what their partner has to do', () => {
  const waits = (id: Id<'users'>): State => ({
    rounds: { [id]: {} },
    scores: {},
  })
  assert.equal(
    said(waits(mia), mia),
    'Waiting for Tom to get into the blue car.',
  )
  assert.equal(said(waits(tom), tom), 'Waiting until Mia is ready.')
})

test('both hear how the race ended', () => {
  const miaIsThere = {
    ...running,
    rounds: { [mia]: { timeMs: 62_000 }, [tom]: {} },
  }
  assert.equal(
    said(miaIsThere, mia, STARTS + 70_000, true),
    '62.0 s. Tom is still driving.',
  )
  assert.equal(
    said(miaIsThere, tom),
    'Mia is there. 62.0 s. You get 90 more seconds.',
  )
  const alone = {
    ...running,
    rounds: { [mia]: {}, [tom]: { gaveUp: true } },
  }
  assert.equal(said(alone, mia), 'Tom gave up.')
  const over = {
    ...running,
    endedAt: STARTS + 66_700,
    rounds: { [mia]: { timeMs: 62_000 }, [tom]: { timeMs: 66_700 } },
  }
  assert.equal(said(over, mia), 'You won in 62.0 s. Tom needed 66.7 s.')
  assert.equal(said(over, tom), 'Mia won in 62.0 s. You needed 66.7 s.')
  assert.equal(phaseOf(over, mia, STARTS + 90_000, STARTS + 80_000), 'free')
  const gone = {
    ...over,
    rounds: { [mia]: { timeMs: 62_000 }, [tom]: { gaveUp: true } },
  }
  assert.equal(said(gone, mia), 'You won in 62.0 s. Tom gave up.')
})

const first = {
  ...running,
  rounds: { [mia]: { timeMs: 62_000 }, [tom]: {} },
}

test('whoever is in can race again once their partner left the car', () => {
  const now = STARTS + 70_000
  assert.equal(phaseOf(first, mia, now, 0, true), 'done')
  assert.equal(phaseOf(first, mia, now, 0, false), 'over')
  assert.equal(phaseOf(first, mia, now, now - 1_000, false), 'free')
  assert.equal(said(first, mia, now), 'You won in 62.0 s. Tom gave up.')
})

test('nobody waits long for a partner who only sits in the car', () => {
  const late = STARTS + 62_000 + LAST_ONE_HAS_MS
  assert.equal(phaseOf(first, mia, late - 1), 'done')
  assert.equal(phaseOf(first, tom, late - 1), 'racing')
  assert.equal(phaseOf(first, mia, late), 'over')
  assert.equal(phaseOf(first, tom, late), 'over')
  assert.equal(said(first, tom, late), 'The race is over. Mia won in 62.0 s.')
})
