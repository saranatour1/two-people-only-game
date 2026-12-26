import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOWNSPEOPLE, findTownsperson } from '../lib/townspeople.ts'

test('everyone has their own id and something to say', () => {
  assert.equal(
    new Set(TOWNSPEOPLE.map(({ id }) => id)).size,
    TOWNSPEOPLE.length,
  )
  for (const { name, opinions, obsession } of TOWNSPEOPLE)
    assert.ok(name && obsession && opinions.length > 0)
})

test('grandma is there', () => {
  assert.ok(findTownsperson('grandma'))
  assert.equal(findTownsperson('nobody'), undefined)
})
