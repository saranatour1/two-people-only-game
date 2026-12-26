import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { WAIT_FOR_FILES, isMissingFile } from './missing-files.ts'

function visit(kept: Map<string, string>, now: number, hasStorage = true) {
  const page = new EventTarget()
  let wait: number | null = null
  runInNewContext(WAIT_FOR_FILES, {
    Date: { now: () => now },
    JSON,
    sessionStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (!hasStorage) throw new Error('no storage')
        kept.set(key, value)
      },
    },
    addEventListener: page.addEventListener.bind(page),
    setTimeout: (_: unknown, ms: number) => (wait = ms),
    document: { querySelectorAll: () => [] },
  })
  const tellIt = () =>
    !page.dispatchEvent(new Event('missing-file', { cancelable: true }))
  const told = tellIt()
  assert.equal(tellIt(), told)
  return told ? wait : null
}

test('waits longer every time, and then gives up', () => {
  const kept = new Map<string, string>()
  const waits = Array.from({ length: 7 }, (_, at) => visit(kept, at * 1_000))
  assert.deepEqual(waits, [2_000, 5_000, 10_000, 20_000, 30_000, 30_000, null])
})

test('starts counting again after a while', () => {
  const kept = new Map<string, string>()
  visit(kept, 0)
  assert.equal(visit(kept, 10 * 60_000), 2_000)
})

test('never tries again when it cannot count', () => {
  assert.equal(visit(new Map(), 0, false), null)
})

test('knows a missing file from a browser without 3D graphics', () => {
  for (const message of [
    'Failed to fetch dynamically imported module: https://example.com/assets/stage-1.js',
    'error loading dynamically imported module: https://example.com/assets/stage-1.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/stage-1.css',
    'Could not load /assets/cat-1.glb: fetch responded with 404',
  ])
    assert.ok(isMissingFile(new Error(message)), message)
  assert.ok(!isMissingFile(new Error('Error creating WebGL context.')))
})

function reloadsWith(field: object) {
  const page = new EventTarget()
  let reloads = 0
  runInNewContext(WAIT_FOR_FILES, {
    Date,
    JSON,
    navigator: { onLine: true },
    location: { reload: () => reloads++ },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    addEventListener: page.addEventListener.bind(page),
    setTimeout: (go: () => void, ms: number) => ms !== 1_000 && go(),
    document: {
      querySelectorAll: (which: string) =>
        which.startsWith('input') ? [field] : [],
    },
  })
  page.dispatchEvent(new Event('missing-file', { cancelable: true }))
  return reloads
}

test('waits for unsent text, but not for a link to copy', () => {
  assert.equal(reloadsWith({ type: 'textarea', value: 'Hello' }), 0)
  assert.equal(
    reloadsWith({ type: 'text', value: 'https://…', readOnly: true }),
    1,
  )
})
