import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHIFTS } from '../lib/catalog.ts'
import { TAKE_HOME, takeHome } from '../lib/family.ts'
import type { TaxClass } from '../lib/family.ts'
import {
  CLAIMED_PER_EURO_BACK,
  FIELDS,
  WORK_FLAT_RATE,
  GUESSED_RETURN_FEE,
  LEFT_FOR_FOOD,
  MAX_QUESTIONS,
  MAX_RECEIPTS,
  QUESTIONS,
  FINE_PER_STRUCK_CLAIM,
  MONTHS_IN_TAX_YEAR,
  baseOf,
  browFor,
  claimsOf,
  inspectorComes,
  isYearOver,
  monthName,
  monthsFor,
  mustFile,
  payable,
  questionOf,
  questionsFor,
  receiptsIn,
  sourceOf,
  sumUp,
  verdictOf,
} from '../lib/tax.ts'
import type { Claim, Receipt } from '../lib/tax.ts'

const single = false
const married = true
const worked = (gross: number, taxClass: TaxClass) => ({
  gross,
  net: takeHome(gross, taxClass),
})
const claim = (amount: number, more: Partial<Claim> = {}): Claim => ({
  id: `claim-${amount}`,
  pile: 'home',
  what: 'Something',
  amount,
  ...more,
})

test('every shift brings the year forward, and dearer ones by more', () => {
  const months = SHIFTS.map(({ pay }) => monthsFor(pay))
  assert.ok(months.every((count) => count >= 1 && count <= MONTHS_IN_TAX_YEAR))
  assert.deepEqual(
    months,
    [...months].sort((one, two) => one - two),
  )
  assert.equal(monthsFor(10_000), MONTHS_IN_TAX_YEAR)
})

test('a full year waits in December', () => {
  assert.equal(monthName(0), 'January')
  assert.equal(monthName(MONTHS_IN_TAX_YEAR - 1), 'December')
  assert.equal(monthName(MONTHS_IN_TAX_YEAR), 'December')
  assert.ok(isYearOver({ months: MONTHS_IN_TAX_YEAR }))
  assert.ok(!isYearOver({}))
})

test('singles have paid just what they owe', () => {
  const base = baseOf({ a: worked(90, 'I'), b: worked(18, 'I') }, single)
  assert.equal(base.paid, base.owed)
  assert.equal(base.workers, 2)
  assert.ok(!mustFile(base))
})

test('a year without work costs nothing', () => {
  assert.deepEqual(baseOf({}, married), {
    wages: 0,
    paid: 0,
    owed: 0,
    workers: 0,
  })
})

test('one married shift helps for the whole year', () => {
  const earned = { a: worked(200, 'I'), b: worked(200, 'I') }
  const { paid, owed } = baseOf(earned, married)
  assert.ok(paid > owed)
})

test('classes IV and IV never have to file, and unequal ones get more back', () => {
  const back = (one: number, two: number) => {
    const base = baseOf({ a: worked(one, 'IV'), b: worked(two, 'IV') }, married)
    assert.ok(!mustFile(base), `${one} and ${two}`)
    return base.paid - base.owed
  }
  assert.ok(back(400, 0) > back(200, 200))
})

test('classes III and V pay some of it back when III does all the work', () => {
  assert.ok(mustFile(baseOf({ a: worked(400, 'III') }, married)))
  const wrongWay = baseOf(
    { a: worked(40, 'III'), b: worked(400, 'V') },
    married,
  )
  assert.ok(wrongWay.paid > wrongWay.owed)
})

test('nobody is asked to file over a few euros', () => {
  const base = { wages: 100, paid: 30, owed: 32, workers: 1 }
  assert.ok(!mustFile(base))
  assert.ok(mustFile({ ...base, owed: 40 }))
})

test('only what cost money left a receipt, and only the dearest are kept', () => {
  const lines = Array.from({ length: 30 }, (_, index) => ({
    id: `${index}`,
    kind: 'order',
    text: 'Anna ordered: Robot mouse.',
    money: index % 2 ? index : -index,
  }))
  const receipts = receiptsIn(lines)
  assert.equal(receipts.length, MAX_RECEIPTS)
  assert.ok(receipts.every(({ amount }) => amount >= 10))
  assert.ok(receipts.every(({ what }) => what === 'Robot mouse'))
  assert.deepEqual(receiptsIn([{ id: 'a', text: 'Nothing happened.' }]), [])
})

test('an empty form claims nothing, and honest answers are free', () => {
  assert.deepEqual(claimsOf({}, [], 'Miso'), [])
  for (const { options } of FIELDS) {
    assert.equal(options[0].amount, 0)
    assert.equal(options[0].asks, undefined)
    for (const { asks, amount } of options.slice(1))
      assert.ok(asks && asks in QUESTIONS && amount > 0)
  }
})

test('a receipt on the wrong pile is a story, and on the right one it is not', () => {
  const receipts: Array<Receipt> = [
    { id: 'plumber', kind: 'repair', what: 'A plumber', amount: 30 },
    { id: 'mouse', kind: 'order', what: 'Robot mouse', amount: 20 },
    { id: 'fine', kind: 'police', what: 'A fine', amount: 10 },
  ]
  const claims = claimsOf(
    { piles: { plumber: 'home', mouse: 'work', fine: 'private' } },
    receipts,
    'Miso',
  )
  assert.deepEqual(
    claims.map(({ id, asks }) => [id, asks]),
    [
      ['plumber', undefined],
      ['mouse', 'goods'],
    ],
  )
})

test('names with a dollar sign stay as they are', () => {
  const [one] = claimsOf({ answers: { pet: 1 } }, [], '$&')
  assert.ok(one.what.includes('$&'))
})

const base = { wages: 300, paid: 100, owed: 100, workers: 2 }

test('the flat rate counts until you find more than that', () => {
  assert.equal(
    sumUp(base, []).refund,
    (2 * WORK_FLAT_RATE) / CLAIMED_PER_EURO_BACK,
  )
  assert.ok(sumUp(base, []).byRate)
  const more = sumUp(base, [claim(80, { pile: 'work' })])
  assert.equal(more.refund, 80 / CLAIMED_PER_EURO_BACK)
  assert.ok(!more.byRate)
})

test('nobody gets back more than they paid', () => {
  assert.equal(sumUp(base, [claim(10_000)]).refund, base.paid)
})

test('a story nobody believes costs more than it was worth', () => {
  const told = sumUp(base, [claim(40)]).refund
  const without = sumUp(base, []).refund
  const caught = sumUp(base, [claim(40, { struck: true })]).refund
  assert.ok(told > without)
  assert.equal(caught, without - FINE_PER_STRUCK_CLAIM)
})

test('the Finanzamt guesses worse than you do', () => {
  const late = verdictOf({ base, claims: [], guessed: true })
  assert.equal(late.refund, -GUESSED_RETURN_FEE)
  assert.ok(late.refund < verdictOf({ base, claims: [] }).refund)
})

test('the eyebrow rises with every story', () => {
  const tall = (count: number, amount = 20) =>
    Array.from({ length: count }, () => claim(amount, { asks: 'goods' }))
  assert.equal(browFor([claim(20)], false), 0)
  assert.equal(browFor(tall(1), false), 1)
  assert.equal(browFor(tall(1, 45), false), 2)
  assert.equal(browFor(tall(5), true), 3)
  assert.equal(browFor([], true), 1)
  assert.ok(inspectorComes(3, 0.9) && !inspectorComes(0, 0.9))
})

test('she asks about the dearest stories, and always about something', () => {
  const claims = [10, 50, 30, 40, 20].map((amount) =>
    claim(amount, { asks: 'goods' }),
  )
  const asked = questionsFor([...claims, claim(99)], () => 0)
  assert.equal(asked.length, MAX_QUESTIONS)
  assert.equal(asked[0].claim, 'claim-50')
  const [honest, ...none] = questionsFor([claim(99)], () => 0.99)
  assert.equal(honest.id, 'honest')
  assert.deepEqual(none, [])
  assert.ok(honest.pet < questionOf(honest).answers.length)
})

test('every question has answers that sound different and hints that help', () => {
  for (const [id, { answers }] of Object.entries(QUESTIONS)) {
    assert.ok(answers.length > 1, id)
    assert.equal(new Set(answers.map(({ says }) => says)).size, answers.length)
    assert.equal(new Set(answers.map(({ hint }) => hint)).size, answers.length)
  }
})

test('nobody says the answer out loud in a hint', () => {
  for (const { answers } of Object.values(QUESTIONS))
    for (const { hint } of answers) assert.ok(hint.startsWith('{who} '), hint)
})

test('a bill leaves enough for the next meal', () => {
  assert.equal(payable(100, 30), 30)
  assert.equal(payable(20, 30), 20 - LEFT_FOR_FOOD)
  assert.equal(payable(2, 30), 0)
})

test('marriage and tax classes agree with each other', () => {
  assert.ok(TAKE_HOME.III > TAKE_HOME.IV && TAKE_HOME.V < TAKE_HOME.I)
})

test('what came to town since then leaves receipts as well', () => {
  const kinds = ['drinks', 'coffee', 'rental', 'fishing']
  const receipts = receiptsIn(
    kinds.map((kind) => ({ id: kind, kind, text: 'Something', money: -5 })),
  )
  assert.equal(receipts.length, kinds.length)
  for (const { kind } of receipts)
    assert.notEqual(sourceOf(kind).from, sourceOf(undefined).from)
})
