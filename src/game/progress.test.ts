import assert from 'node:assert/strict'
import { test } from 'node:test'
import { beginWait, countFiles, onProgress, progress } from './progress.ts'

const manager: Parameters<typeof countFiles>[0] = {}
countFiles(manager)
const files = (loaded: number, total: number) =>
  manager.onProgress!('', loaded, total)

test('a wait goes from nothing to all of its files', () => {
  beginWait()
  assert.equal(progress(), 0)
  files(1, 4)
  assert.equal(progress(), 0.25)
  files(4, 4)
  assert.equal(progress(), 1)
})

test('files that turn up later do not take it back', () => {
  beginWait()
  files(6, 8)
  assert.equal(progress(), 0.5)
  files(6, 20)
  assert.equal(progress(), 0.5)
  files(20, 20)
  assert.equal(progress(), 1)
})

test('the next wait counts only what is still to come', () => {
  files(20, 24)
  beginWait()
  assert.equal(progress(), 0)
  files(22, 24)
  assert.equal(progress(), 0.5)
})

test('tells whoever listens, until they stop', () => {
  let heard = 0
  const stop = onProgress(() => heard++)
  files(23, 24)
  assert.equal(heard, 1)
  stop()
  files(24, 24)
  assert.equal(heard, 1)
})
