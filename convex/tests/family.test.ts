import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TAKE_HOME, takeHome, taxClassOf } from '../lib/family.ts'
import type { Family } from '../lib/family.ts'
import { SHIFTS } from '../lib/catalog.ts'

const [anna, ben] = ['anna', 'ben'] as Array<never>
const married: Family['married'] = { why: 'tax', at: 0 }

test('nobody earns less than before by being single', () => {
  for (const { pay } of SHIFTS) assert.equal(takeHome(pay, 'I'), pay)
})

test('marriage changes the tax class, and moving out changes it back', () => {
  assert.equal(taxClassOf(undefined, anna, 2), 'I')
  assert.equal(taxClassOf({ married }, anna, 2), 'IV')
  assert.equal(taxClassOf({ married }, anna, 1), 'I')
  const three = { married: { ...married, top: anna } }
  assert.equal(taxClassOf(three, anna, 2), 'III')
  assert.equal(taxClassOf(three, ben, 2), 'V')
})

test('III and V only pay off for unequal earners', () => {
  const { III, IV, V } = TAKE_HOME
  assert.ok(III + V < IV * 2)
  assert.ok(420 * III + 90 * V > (420 + 90) * IV)
})
