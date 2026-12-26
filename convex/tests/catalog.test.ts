import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leftToPickUp } from '../lib/catalog.ts'

test('what somebody holds is not there for the other one', () => {
  assert.equal(leftToPickUp({ kibble: 1 }, 'kibble', [null]), 1)
  assert.equal(leftToPickUp({ kibble: 1 }, 'kibble', ['kibble']), 0)
  assert.equal(leftToPickUp({ kibble: 2 }, 'kibble', ['kibble']), 1)
  assert.equal(leftToPickUp({ kibble: 1 }, 'kibble', ['tuna']), 1)
  assert.equal(leftToPickUp({}, 'kibble', []), 0)
})
