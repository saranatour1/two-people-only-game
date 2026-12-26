import assert from 'node:assert/strict'
import { test } from 'node:test'
import { afterAction, expectWork, finishWork } from '../lib/afterAction.ts'

test('work waits until the action is done, also work that adds work', async () => {
  const ctx = { db: {} } as never
  const done: Array<string> = []
  expectWork(ctx)
  afterAction(ctx, async () => {
    done.push('first')
    afterAction(ctx, async () => void done.push('last'))
  })
  assert.deepEqual(done, [])
  await finishWork(ctx)
  assert.deepEqual(done, ['first', 'last'])
  await finishWork(ctx)
  assert.equal(done.length, 2)
})

test('work without somebody who does it is refused', () => {
  assert.throws(() => afterAction({ db: {} } as never, async () => {}))
})
