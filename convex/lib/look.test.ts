import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blobLook, plain } from './look.ts'

test('a look from when players were asked for a gender still fits', () => {
  const look = plain('pear', 'scarf')
  assert.deepEqual(blobLook({ ...look, gender: 'woman' }), look)
  assert.deepEqual(blobLook({ ...look, gender: null }), look)
  assert.deepEqual(blobLook(look), look)
})

test('people from before the blobs choose again', () => {
  const look = { ...plain('pear', 'scarf'), gender: null, person: 'braid' }
  assert.equal(blobLook(look), null)
  assert.equal(blobLook(undefined), null)
})

test('a look from before there were hairstyles still fits', () => {
  const look = plain('sprout', 'stripes')
  assert.equal(blobLook(look)?.hairstyle ?? null, null)
  assert.deepEqual(blobLook({ ...look, hairstyle: 'bob' }), {
    ...look,
    hairstyle: 'bob',
  })
})
