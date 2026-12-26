import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkWords } from '../lib/words.ts'

test('keeps links and line breaks, and drops what nobody can see', () => {
  assert.deepEqual(checkWords(' https://a.de\r\n\n\n\nb\u202e\u0000 ', 20), {
    text: 'https://a.de\n\nb',
  })
})

test('refuses nothing and too much', () => {
  assert.ok('problem' in checkWords(' \n\u200b', 10))
  assert.ok('problem' in checkWords('12345678901', 10))
})
