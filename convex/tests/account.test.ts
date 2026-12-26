import assert from 'node:assert/strict'
import { test } from 'node:test'
import { forgetName, withoutName } from '../lib/account.ts'

test('takes a name out of a line, and no other name that contains it', () => {
  assert.equal(
    withoutName('Anna forgave Annabel. Anna’s idea, says Hanna.', 'Anna'),
    'Someone forgave Annabel. Someone’s idea, says Hanna.',
  )
  assert.equal(withoutName('Jörg fell asleep.', 'J'), 'Jörg fell asleep.')
})

test('takes names with signs in them as they are', () => {
  assert.equal(
    withoutName('a.b* moved out. aXb stays.', 'a.b*'),
    'Someone moved out. aXb stays.',
  )
  assert.equal(withoutName('x-[1] is $&.', 'x-[1]'), 'Someone is $&.')
})

test('finds the name in everything a flat stores', () => {
  const flat = {
    petName: 'Anna',
    doner: { said: { text: 'Anna smells of garlic.', at: 1 } },
    insurance: { players: { u1: { card: { until: 2, by: 'Anna' } } } },
    moved: { by: 'u2', at: 3 },
    list: [{ text: 'Anna' }, 4, null],
  }
  assert.deepEqual(forgetName(flat, 'Anna'), {
    petName: 'Anna',
    doner: { said: { text: 'Someone smells of garlic.', at: 1 } },
    insurance: { players: { u1: { card: { until: 2, by: 'Someone' } } } },
    moved: { by: 'u2', at: 3 },
    list: [{ text: 'Someone' }, 4, null],
  })
})

test('gives back the very same value when there is nothing to forget', () => {
  const kitchen = { said: { text: 'Burnt.', at: 1 }, table: ['pasta'] }
  assert.equal(forgetName(kitchen, 'Anna'), kitchen)
})
