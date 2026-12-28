import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'
import { tellAboutAgent } from '../../cloudflare/agents.ts'

const SITE = 'https://two-people-only.online'

async function sentAbout(path: string, headers: Record<string, string>) {
  const sent: Array<Record<string, unknown>> = []
  mock.method(globalThis, 'fetch', async (_: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)))
    return new Response()
  })
  await tellAboutAgent(new Request(`${SITE}${path}`, { headers }), 'site')
  return sent
}

afterEach(() => mock.restoreAll())

test('tells which page an AI crawler read', async () => {
  const [hit] = await sentAbout('/llms.txt', { 'user-agent': 'GPTBot/1.3' })
  assert.equal(hit?.path, '/llms.txt')
  assert.equal(hit?.host, 'two-people-only.online')
  assert.equal(hit?.userAgent, 'GPTBot/1.3')
})

test('never tells an invite or email code', async () => {
  const from = {
    'user-agent': 'ChatGPT-User/1.0',
    referer: `${SITE}/?join=SECRET`,
  }
  for (const path of [
    '/join/SECRET',
    '/?join=SECRET',
    '/confirm-email?code=SECRET',
  ])
    assert.doesNotMatch(JSON.stringify(await sentAbout(path, from)), /SECRET/)
})

test('says nothing about players', async () => {
  const headers = {
    'user-agent': 'Mozilla/5.0 Chrome/150.0',
    accept: 'text/html',
  }
  assert.deepEqual(await sentAbout('/', headers), [])
})

test('does not fail when Databuddy is down', async () => {
  mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('down')
  })
  const headers = { 'user-agent': 'GPTBot/1.3' }
  await tellAboutAgent(new Request(SITE, { headers }), 'site')
})
