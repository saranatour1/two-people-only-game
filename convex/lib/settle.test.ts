import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ROLL,
  WAYS,
  onlyResidents,
  choicesFor,
  canBeSettled,
  pickToStore,
  outcomeOfRound,
  roundAsSeenBy,
  withoutJob,
} from './settle.ts'
import type { Debt, Round, Settle, Way } from './settle.ts'

const anna = 'anna' as Round['by']
const ben = 'ben' as Round['by']
/** Anna has asked. */
const round = (way: Way, one?: string, other?: string): Round => ({
  id: 'round',
  job: 'dishes',
  way,
  by: anna,
  at: 0,
  picks: { ...(one && { [anna]: one }), ...(other && { [ben]: other }) },
})
const loserOf = (way: Way, one: string, other: string) =>
  outcomeOfRound(round(way, one, other), ben, Math.random)?.loser

test('rock beats scissors, scissors beat paper and paper beats rock', () => {
  for (const [winner, loser] of [
    ['rock', 'scissors'],
    ['scissors', 'paper'],
    ['paper', 'rock'],
  ]) {
    assert.equal(loserOf('hands', winner, loser), ben)
    assert.equal(loserOf('hands', loser, winner), anna)
    assert.equal(loserOf('hands', winner, winner), undefined)
  }
})

test('nothing is decided until everyone who has to pick has picked', () => {
  for (const way of WAYS)
    assert.equal(outcomeOfRound(round(way), ben, Math.random), null)
  assert.equal(outcomeOfRound(round('hands', 'rock'), ben, Math.random), null)
  assert.equal(
    outcomeOfRound(round('dice', undefined, '3'), ben, Math.random),
    null,
  )
  assert.equal(outcomeOfRound(round('guess', 'left'), ben, Math.random), null)
})

test('whoever tosses the coin has no say, and a right call wins', () => {
  assert.deepEqual(choicesFor(round('coin'), anna), [])
  const call = (side: string, random: number) =>
    outcomeOfRound(round('coin', undefined, side), ben, () => random)
  assert.deepEqual(call('heads', 0.2), { landed: 'heads', loser: anna })
  assert.deepEqual(call('heads', 0.8), { landed: 'tails', loser: ben })
  assert.deepEqual(call('tails', 0.8), { landed: 'tails', loser: anna })
})

test('a die shows one to six, and the lower one loses', () => {
  assert.equal(
    pickToStore(ROLL, () => 0),
    '1',
  )
  assert.equal(
    pickToStore(ROLL, () => 0.999),
    '6',
  )
  assert.equal(
    pickToStore('rock', () => 0),
    'rock',
  )
  assert.equal(loserOf('dice', '2', '5'), anna)
  assert.equal(loserOf('dice', '6', '1'), ben)
  assert.equal(loserOf('dice', '4', '4'), undefined)
})

test('finding the treat wins, and the empty hand does not', () => {
  assert.equal(loserOf('guess', 'left', 'left'), anna)
  assert.equal(loserOf('guess', 'left', 'right'), ben)
})

test('no way is kinder to whoever asks', () => {
  for (const way of WAYS) {
    let lost = 0
    let decided = 0
    for (let i = 0; i < 20_000; i++) {
      const [one, other] = [anna, ben].map((id) => {
        const all = choicesFor(round(way), id)
        const any = all[Math.floor(Math.random() * all.length)]
        return any && pickToStore(any, Math.random)
      })
      const end = outcomeOfRound(round(way, one, other), ben, Math.random)
      if (!end?.loser) continue
      decided++
      if (end.loser === anna) lost++
    }
    assert.ok(Math.abs(lost / decided - 0.5) < 0.03, way)
  }
})

test('no pick is better than another against somebody who picks at random', () => {
  // Every pick of Anna's against every one of Ben's, and both sides of a coin.
  const all = (way: Way, id: Round['by']) =>
    way === 'dice'
      ? [0, 1, 2, 3, 4, 5].map((side) => pickToStore(ROLL, () => side / 6))
      : choicesFor(round(way), id)
  for (const way of WAYS)
    for (const [me, them] of [
      [anna, ben],
      [ben, anna],
    ]) {
      // Nobody chooses what the die shows, so all its sides count as one pick.
      const mine =
        way === 'dice' ? [all(way, me)] : all(way, me).map((one) => [one])
      for (const picks of mine) {
        const ends = picks.flatMap((pick) => {
          const theirs = all(way, them)
          return (theirs.length ? theirs : [undefined]).flatMap((other) =>
            [0.25, 0.75].map((luck) => {
              const [one, two] = me === anna ? [pick, other] : [other, pick]
              return outcomeOfRound(round(way, one, two), ben, () => luck)
                ?.loser
            }),
          )
        })
        const lost = ends.filter((loser) => loser === me).length
        const won = ends.filter((loser) => loser === them).length
        assert.ok(won > 0)
        assert.equal(won, lost, `${way}: ${picks.join()}`)
      }
    }
})

test('you see that the other one has picked, but never what', () => {
  for (const way of WAYS)
    for (const [me, them] of [
      [anna, ben],
      [ben, anna],
    ]) {
      const seen = (pick: string) =>
        roundAsSeenBy({ ...round(way), picks: { [them]: pick } }, me)
      const picks = way === 'dice' ? ['1', '6'] : choicesFor(round(way), them)
      for (const pick of picks) {
        assert.equal(seen(pick).theyPicked, true)
        assert.equal(seen(pick).picked, false)
        assert.deepEqual(seen(pick), seen(picks[0]), way)
      }
      // Not even your own die, or you would call a bad one off.
      const own = (pick: string) =>
        roundAsSeenBy({ ...round(way), picks: { [me]: pick } }, me)
      assert.deepEqual(own('1'), own('6'))
    }
})

test('a job that is done is owed by nobody, and no longer worth a round', () => {
  const debt = (job: Debt['job']): Debt => ({
    job,
    way: 'coin',
    who: ben,
    at: 0,
  })
  const settle: Settle = {
    round: round('dice'),
    owes: [debt('feed'), debt('trash')],
  }
  assert.deepEqual(withoutJob(settle, 'feed')?.owes, [debt('trash')])
  assert.equal(withoutJob(settle, 'feed')?.round, settle.round)
  assert.equal(withoutJob(settle, 'dishes')?.round, undefined)
  assert.equal(withoutJob(settle, 'cook'), null)
  assert.equal(withoutJob(undefined, 'cook'), null)
})

test('whoever moves out takes their rounds and their debts along', () => {
  const settle: Settle = {
    round: round('coin'),
    last: { ...round('coin', undefined, 'heads'), loser: ben },
    owes: [{ job: 'feed', way: 'coin', who: ben, at: 0 }],
  }
  const carla = 'carla' as Round['by']
  assert.deepEqual(onlyResidents(settle, [anna, ben]), settle)
  assert.deepEqual(onlyResidents(settle, [anna, carla]), {
    round: settle.round,
    last: null,
    owes: [],
  })
  assert.equal(onlyResidents(settle, [ben, carla]).round, null)
})

test('there is only something to settle while there is something to do', () => {
  const clean = { hasPet: false, cooked: true, dirty: false, trash: 0 }
  for (const job of ['feed', 'bath', 'cook', 'dishes', 'trash'] as const)
    assert.equal(canBeSettled(job, clean), false, job)
  assert.ok(canBeSettled('feed', { ...clean, hasPet: true }))
  assert.ok(canBeSettled('trash', { ...clean, trash: 2 }))
  assert.ok(canBeSettled('dishes', { ...clean, dirty: true }))
  assert.ok(canBeSettled('cook', { ...clean, cooked: false }))
})
