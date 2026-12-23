import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DAY,
  FORMS,
  MAX_DAYS,
  answered,
  daysDue,
  fetched,
  formOf,
  isOpenAgain,
  moneyDue,
  refusalOf,
} from './benefits.ts'
import type { Paper } from './benefits.ts'

const by = 'anna' as never
const sent: Paper = { state: 'sent', by, answerAt: 0 }
const yes = () => 0.99
const no = () => 0

test('each form is for somebody', () => {
  const rich = { wallet: 9_000, childSince: null, now: 0 }
  for (const { id } of FORMS) assert.ok(refusalOf(id, rich), id)
  const poor = { wallet: 0, childSince: 0, now: DAY }
  for (const { id } of FORMS) assert.equal(refusalOf(id, poor), null, id)
  assert.ok(refusalOf('elterngeld', { ...poor, now: 14 * DAY }))
})

test('they can say no once', () => {
  const at = { childSince: null, now: 5 }
  const refused = answered('wohngeld', sent, at, no)
  assert.equal(refused.state, 'refused')
  assert.ok(refused.reason)
  const again = answered('wohngeld', { ...sent, objected: true }, at, no)
  assert.equal(again.state, 'granted')
})

test('money comes on approval and then every day, for a few days at most', () => {
  const paper = answered('kindergeld', sent, { childSince: 0, now: 100 }, yes)
  assert.equal(daysDue(paper, 100), 1)
  assert.equal(daysDue(paper, 100 + DAY), 2)
  assert.equal(daysDue(paper, 100 + 50 * DAY), MAX_DAYS)
  const papers = fetched({ kindergeld: paper }, 100 + 50 * DAY + 5)
  assert.equal(moneyDue(papers, 100 + 50 * DAY + 5), 0)
  assert.equal(moneyDue(papers, 100 + 51 * DAY), formOf('kindergeld').perDay)
})

test('housing benefit runs out, and can be asked for again', () => {
  const { days, perDay } = formOf('wohngeld')
  const paper = answered('wohngeld', sent, { childSince: null, now: 0 }, yes)
  let papers: Record<string, Paper> = { wohngeld: paper }
  let paid = 0
  for (let now = 0; now < 30 * DAY; now += DAY / 2) {
    paid += moneyDue(papers, now)
    papers = fetched(papers, now)
  }
  assert.equal(paid, days! * perDay)
  assert.equal(isOpenAgain(papers.wohngeld, DAY), false)
  assert.equal(isOpenAgain(papers.wohngeld, days! * DAY), true)
})

test('parental allowance ends with the child’s first two weeks', () => {
  const paper = answered(
    'elterngeld',
    sent,
    { childSince: 0, now: 13.5 * DAY },
    yes,
  )
  assert.equal(daysDue(paper, 13.5 * DAY), 1)
  assert.equal(daysDue(paper, 30 * DAY), 1)
})
