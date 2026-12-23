import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FLAT_LEVEL } from '../../world/levels.ts'
import { INDOORS } from '../moves/movement.ts'
import { stubbedOn } from './stub.ts'

const table = { x: 0, z: 0, w: 2, d: 2, toe: 'table' }
const shelf = { x: 5, z: 0, w: 2, d: 2 }
const at = (x: number, z: number, speed: number) =>
  stubbedOn([table, shelf], { x, z }, speed)

test('running into a table hurts anywhere, walking only at its corners', () => {
  assert.equal(at(0, 1.2, INDOORS.run), 'table')
  assert.equal(at(0, 1.2, INDOORS.walk), null)
  assert.equal(at(1.1, 1.2, INDOORS.walk), 'table')
})

test('nothing hurts beside a table, or at furniture without legs', () => {
  assert.equal(at(0, 1.4, INDOORS.run), null)
  assert.equal(at(5, 1.2, INDOORS.run), null)
})

test('both tables in the flat have what it takes', () => {
  const names = FLAT_LEVEL.blocks.flatMap(({ toe }) => toe ?? [])
  assert.ok(names.includes('dining table') && names.includes('coffee table'))
})
