import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as arrivals from '../lib/arrivals.ts'
import { ARRIVALS, hasArrived, isHere } from '../lib/arrivals.ts'
import { beginAboutMusic } from '../lib/trouble.ts'

type Flat = Parameters<typeof arrivals.arrivedIn>[0]
const EMPTY = Object.fromEntries(
  [
    'favourite',
    'people',
    'players',
    'benefits',
    ...ARRIVALS.map(({ id }) => id),
  ]
    .filter((name) => name !== 'favours')
    .map((name) => [name, undefined]),
) as Flat
const arrivedIn = (known: Partial<Flat>) =>
  arrivals.arrivedIn({ ...EMPTY, ...known })
const nextArrival = (known: Partial<Flat>) =>
  arrivals.nextArrival({ ...EMPTY, ...known })
const freshIn = (known: Partial<Flat>) =>
  arrivals.freshIn({ ...EMPTY, ...known })

const ids = ARRIVALS.map(({ id }) => id)

test('every evening brings one thing, until all of them are there', () => {
  let arrived: Array<string> = []
  for (const id of ids) {
    const next = nextArrival({ favourite: { arrived } })
    assert.equal(next, id)
    arrived = [...arrived, next!]
  }
  assert.equal(nextArrival({ favourite: { arrived } }), undefined)
  assert.deepEqual(arrivedIn({ favourite: { arrived } }), ids)
})

test('a new flat has none of them, and everything else', () => {
  assert.deepEqual(arrivedIn({}), [])
  assert.equal(isHere([], 'driving'), false)
  assert.equal(isHere([], 'benefits'), false)
  assert.equal(isHere(['offices'], 'benefits'), true)
  assert.equal(isHere([], 'tax'), false)
  assert.equal(isHere(['offices'], 'tax'), true)
  for (const name of [
    'kitchen',
    'trash',
    'walkies',
    'people',
    'settle',
    'obsessions',
    'heidepark',
  ])
    assert.equal(isHere([], name), true)
})

test('what a flat has begun is there, and does not cost it an evening', () => {
  const house = {
    driving: { parked: { x: 1, z: 2, turn: 0 } },
    offices: { permits: ['mia'] },
  }
  assert.deepEqual(arrivedIn(house), ['offices', 'driving'])
  assert.equal(nextArrival(house), 'doner')
  assert.deepEqual(arrivedIn({ benefits: { papers: { wohngeld: {} } } }), [])
  const paper = { state: 'waiting' }
  assert.deepEqual(arrivedIn({ benefits: { papers: { wohngeld: paper } } }), [
    'offices',
  ])
  assert.deepEqual(arrivedIn({ players: { mia: { jailUntil: 5 } } }), [
    'police',
  ])
})

test('empty lists of somebody who moved out are not a beginning', () => {
  const left = {
    doner: { players: {} },
    tiergarten: { rests: {} },
    police: { players: {}, visit: undefined },
    trouble: { said: { text: 'He left.', at: 5 } },
    family: { ask: undefined },
    people: { known: {}, favours: {}, asks: {} },
  }
  assert.deepEqual(arrivedIn(left), [])
})

test('the Heide Park costs nobody an evening, whatever was stored before', () => {
  const arrived = ['offices', 'doner', 'tiergarten', 'heidepark']
  const favourite = { arrived, last: { brings: 'heidepark' } }
  assert.equal(isHere([], 'heidepark'), true)
  assert.equal(nextArrival({ favourite }), 'trouble')
  assert.deepEqual(arrivedIn({ favourite }), ['offices', 'doner', 'tiergarten'])
  assert.equal(freshIn({ favourite }), null)
})

test('talking to people is not doing them a favour', () => {
  const known = (folk: { helpedAt?: number }) => ({
    people: { known: { mia: { baker: folk } } },
  })
  assert.deepEqual(arrivedIn(known({})), [])
  assert.deepEqual(arrivedIn(known({ helpedAt: 5 })), ['favours'])
})

test('loud music brings neither the police nor the bike thieves', () => {
  const crook = (crime: string) => ({
    police: { players: { mia: { done: { [crime]: 5 } } } },
  })
  assert.deepEqual(arrivedIn(crook('music')), [])
  assert.deepEqual(arrivedIn(crook('bell')), ['police'])
  const now = beginAboutMusic('a', 5)
  assert.deepEqual(arrivedIn({ trouble: { now } as object }), [])
  assert.deepEqual(arrivedIn({ trouble: { last: 'leak' } }), ['trouble'])
  assert.deepEqual(arrivedIn({ trouble: { lock: 2 } }), ['trouble'])
})

test('something is new until somebody has tried it', () => {
  const favourite = { arrived: ['doner'], last: { brings: 'doner' } }
  assert.equal(freshIn({ favourite }), 'doner')
  assert.equal(freshIn({ favourite, doner: { stamps: 1 } }), null)
  assert.equal(freshIn({}), null)
})

test('one thing can be asked for with only what tells it', () => {
  const favourite = { arrived: ['doner'] }
  assert.ok(hasArrived({ favourite, doner: undefined }, 'doner'))
  assert.ok(!hasArrived({ favourite, driving: undefined }, 'driving'))
  assert.ok(hasArrived({ favourite, people: { asks: { mia: 1 } } }, 'favours'))
})

test('only homes that wait for something are asked what they have used', () => {
  const ids = arrivals.ARRIVALS.map(({ id }) => id)
  const partsFor = (favourite: Flat['favourite']) =>
    arrivals.partsTellingArrivals({ favourite })
  assert.deepEqual(partsFor({ arrived: ids }), [])
  assert.deepEqual(partsFor({ arrived: ids, last: { brings: 'doner' } }), [
    'doner',
  ])
  assert.deepEqual(partsFor({ arrived: ids.filter((id) => id !== 'police') }), [
    'police',
    'players',
  ])
  assert.ok(partsFor(undefined).includes('benefits'))
})
