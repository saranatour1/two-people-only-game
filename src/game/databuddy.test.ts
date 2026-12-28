import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { DATABUDDY, SKIP_REFUSALS } from './databuddy.ts'

test('hides the code in an invite link', () => {
  assert.equal(DATABUDDY['data-mask-patterns'], '["/join/*"]')
})

test('sends everything but refused moves', () => {
  const window = {} as {
    databuddyConfig: { beforeSend(event: object): boolean }
  }
  runInNewContext(SKIP_REFUSALS, { window })
  const { beforeSend } = window.databuddyConfig
  assert.equal(beforeSend({ errorType: 'ConvexError' }), false)
  assert.equal(beforeSend({ errorType: 'TypeError' }), true)
  assert.equal(beforeSend({ path: '/' }), true)
})
