import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DAY,
  MAX_DAYS,
  answered,
  daysDue,
  fetched,
  formOf,
  isOpenAgain,
  moneyDue,
  refusalOf,
} from '../lib/benefits.ts'
import type { Paper } from '../lib/benefits.ts'

const by = 'anna' as never
const sent: Paper = { state: 'sent', by, answerAt: 0 }
const yes = () => 0.99
const no = () => 0

test('housing benefit is for whoever has little money', () => {
  const { under } = formOf('wohngeld')
  assert.equal(refusalOf('wohngeld', under - 1), null)
  assert.ok(refusalOf('wohngeld', under))
})

test('they can say no once', () => {
  const refused = answered('wohngeld', sent, 5, no)
  assert.equal(refused.state, 'refused')
  assert.ok(refused.reason)
  const again = answered('wohngeld', { ...sent, objected: true }, 5, no)
  assert.equal(again.state, 'granted')
})

test('money comes on approval and then every day, for a few days at most', () => {
  const paper = answered('wohngeld', sent, 100, yes)
  assert.equal(daysDue(paper, 100), 1)
  assert.equal(daysDue(paper, 100 + DAY), 2)
  assert.equal(daysDue(paper, 100 + 5 * DAY), MAX_DAYS)
  const papers = fetched({ wohngeld: paper }, 100 + 5 * DAY + 5)
  assert.equal(moneyDue(papers, 100 + 5 * DAY + 5), 0)
  assert.equal(moneyDue(papers, 100 + 6 * DAY), formOf('wohngeld').perDay)
})

test('housing benefit runs out, and can be asked for again', () => {
  const { days, perDay } = formOf('wohngeld')
  const paper = answered('wohngeld', sent, 0, yes)
  let papers: Record<string, Paper> = { wohngeld: paper }
  let paid = 0
  for (let now = 0; now < 30 * DAY; now += DAY / 2) {
    paid += moneyDue(papers, now)
    papers = fetched(papers, now)
  }
  assert.equal(paid, days * perDay)
  assert.equal(isOpenAgain(papers.wohngeld, DAY), false)
  assert.equal(isOpenAgain(papers.wohngeld, days * DAY), true)
})
