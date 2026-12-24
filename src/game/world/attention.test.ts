import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { attention } from './attention.ts'
import type { Pet } from './attention'

const head = new Vector3(1, 0.4, 0)
const pet: Pet = {
  head,
  bond: null,
  mood: 'content',
  races: false,
  fear: 0,
}
const you = { x: 0, z: 0, doing: null, touches: false }

test('people look at a pet that is close, and not at one across the room', () => {
  assert.equal(attention(pet, you).sees, head)
  assert.equal(attention(pet, { ...you, x: -4 }).sees, null)
  assert.equal(attention(null, you).sees, null)
})

test('nobody looks up from the phone, unless the pet runs past', () => {
  const texts = { ...you, doing: { id: 'text', count: 1 } } as const
  assert.equal(attention(pet, texts).sees, null)
  assert.deepEqual(attention({ ...pet, races: true }, texts), {
    sees: head,
    mood: 'worried',
  })
})

test('whoever is angry at the pet glares at it, and shouts across the room', () => {
  const angry = { ...you, angry: true }
  assert.equal(attention(pet, angry).mood, 'annoyed')
  const shouts = { ...angry, x: -4, doing: { id: 'argue', count: 1 } } as const
  assert.deepEqual(attention(pet, shouts), { sees: head, mood: 'furious' })
  // An argument with your partner is not about the pet.
  assert.equal(attention(pet, { ...shouts, angry: false }).sees, null)
  const purrs = { ...pet, bond: 'loves' } as const
  assert.equal(attention(purrs, { ...angry, touches: true }).mood, 'glad')
})

test('a face shows how the stroking goes', () => {
  const face = (more: Partial<Pet>, touches = true) =>
    attention({ ...pet, ...more }, { ...you, touches }).mood
  assert.equal(face({}), 'tender')
  assert.equal(face({ bond: 'loves' }), 'glad')
  assert.equal(face({ bond: 'hates' }), 'worried')
  assert.equal(face({ bond: 'cross' }), 'sad')
  assert.equal(face({ fear: 0.8 }), 'worried')
  // Whoever only stands there has nothing to do with it.
  assert.equal(face({ bond: 'hates' }, false), null)
  assert.equal(face({ mood: 'loved' }, false), 'glad')
})
