import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entryOf, newerThan } from './new-version.ts'

const page = (hash: string) =>
  `<link rel="modulepreload" href="/assets/index-${hash}.js"/><script type="module" src="/assets/index-${hash}.js"></script>`

test('finds the file a page starts with, in the page and in an address', () => {
  assert.equal(entryOf(page('Dp_T-W2')), '/assets/index-Dp_T-W2.js')
  assert.equal(
    entryOf('https://example.com/assets/index-Dp_T-W2.js'),
    '/assets/index-Dp_T-W2.js',
  )
})

test('knows a newer version by its file', () => {
  const old = entryOf(page('old'))
  assert.equal(newerThan(old, page('new')), '/assets/index-new.js')
  assert.equal(newerThan(old, page('old')), null)
})

test('leaves the page alone when it cannot tell', () => {
  assert.equal(newerThan(null, page('new')), null)
  assert.equal(newerThan(entryOf(page('old')), '<h1>Bad gateway</h1>'), null)
})
