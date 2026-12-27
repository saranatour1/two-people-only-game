import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { FLAT_FILES } from './files.ts'
import { readPack } from './read.ts'

const PACK = {
  url: '/flat.pack',
  files: [
    ['/a', 3],
    ['/b', 1],
    ['/c', 4],
  ],
} as const
const answer = (...chunks: Array<Array<number>>) =>
  new Response(
    new ReadableStream({
      start(stream) {
        for (const chunk of chunks) stream.enqueue(new Uint8Array(chunk))
        stream.close()
      },
    }),
  )

test('files come out whole, however the bytes are cut', async () => {
  for (const chunks of [
    [[1, 2, 3, 4, 5, 6, 7, 8]],
    [
      [1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ],
    [[1], [2], [3], [4], [5], [6], [7], [8]],
  ]) {
    const files = readPack(PACK, async () => answer(...chunks))
    assert.deepEqual([...(await files.get('/a')!)], [1, 2, 3])
    assert.deepEqual([...(await files.get('/b')!)], [4])
    assert.deepEqual([...(await files.get('/c')!)], [5, 6, 7, 8])
  }
})

test('a pack that breaks off keeps the files it had', async () => {
  const files = readPack(PACK, async () => answer([1, 2, 3, 4, 5]))
  assert.deepEqual([...(await files.get('/b')!)], [4])
  await assert.rejects(files.get('/c')!)
})

test('a missing pack fails every file', async () => {
  const files = readPack(PACK, async () => new Response(null, { status: 404 }))
  for (const path of ['/a', '/b', '/c']) await assert.rejects(files.get(path)!)
})

test('every packed file is there once', () => {
  assert.equal(new Set(FLAT_FILES).size, FLAT_FILES.length)
  for (const path of FLAT_FILES)
    assert.ok(existsSync(`src/assets${path}`), path)
})
