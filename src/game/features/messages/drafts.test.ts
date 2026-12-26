import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDrafts } from './drafts.ts'

const slow = (most: number) => {
  const sent: Array<string> = []
  const deliver = async (text: string) => {
    await new Promise((done) => setTimeout(done, 1))
    if (sent.length >= most) return false
    sent.push(text)
    return true
  }
  return { sent, deliver }
}

test('quick messages arrive in order and leave what is typed since', async () => {
  const drafts = createDrafts()
  const { sent, deliver } = slow(9)
  drafts.set('town', 'one')
  const sending = drafts.send('town', deliver)
  assert.equal(drafts.get('town'), '')
  drafts.set('town', 'two')
  void drafts.send('town', deliver)
  drafts.set('town', 'thr')
  await sending
  assert.deepEqual(sent, ['one', 'two'])
  assert.equal(drafts.get('town'), 'thr')
})

test('refused messages come back in order, with what is typed since', async () => {
  const drafts = createDrafts()
  const { sent, deliver } = slow(1)
  drafts.set('town', 'one')
  const sending = drafts.send('town', deliver)
  for (const text of ['two', 'three']) {
    drafts.set('town', text)
    void drafts.send('town', deliver)
  }
  drafts.set('town', 'fo')
  await sending
  assert.deepEqual(sent, ['one'])
  assert.equal(drafts.get('town'), 'two three fo')
})

test('the two chats do not wait for each other', async () => {
  const drafts = createDrafts()
  const { sent, deliver } = slow(9)
  drafts.set('town', 'hello')
  void drafts.send('town', () => new Promise(() => {}))
  drafts.set('home', 'hi')
  await drafts.send('home', deliver)
  assert.deepEqual(sent, ['hi'])
})
