import assert from 'node:assert/strict'
import { test } from 'node:test'
import { landingOf } from './landing.ts'

const house = { building: 3, flat: 2, boxOnMat: true }
const mine = { flat: 2, lit: true, boxOnMat: true }

test('your own door is on the landing before the server answers', () => {
  for (const told of [undefined, null])
    assert.deepEqual(landingOf(told, house), {
      building: 3,
      myFlat: 2,
      flats: [mine],
    })
})

test('a home without an address still has a door', () => {
  const { myFlat, flats } = landingOf(undefined, {
    building: null,
    flat: null,
    boxOnMat: false,
  })
  assert.deepEqual(
    flats.map(({ flat }) => flat),
    [myFlat],
  )
})

test('what the server says about the landing counts', () => {
  const told = {
    building: 3,
    myFlat: 2,
    flats: [{ flat: 0, lit: false, boxOnMat: false }, mine],
  }
  assert.equal(landingOf(told, house), told)
})
