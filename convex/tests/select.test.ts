import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Doc } from '../_generated/dataModel'
import { select } from '../lib/select.ts'

const event = {
  _id: 'e1',
  _creationTime: 1,
  householdId: 'h1',
  text: 'Mo fed the cat.',
} as unknown as Doc<'events'>

test('select gives the named fields and nothing else', () => {
  assert.deepEqual(select(event, ['_id', 'text', 'money']), {
    _id: 'e1',
    text: 'Mo fed the cat.',
  })
})

test('select knows the fields of a table and the types they have', () => {
  const picked: { text: string; money?: number } = select(event, [
    'text',
    'money',
  ])
  assert.equal(picked.text, 'Mo fed the cat.')
  // @ts-expect-error
  select(event, ['joinCode'])
  // @ts-expect-error
  assert.equal(select(event, ['text']).money, undefined)
})

const DEFINITIONS =
  /= (query|mutation|action|internalQuery|internalMutation|internalAction)\(\{([\s\S]*?)\n\}\)/g

test('internal functions say what they return, public ones leave it to TypeScript', () => {
  const folder = new URL('../model/', import.meta.url)
  const wrong: Array<string> = []
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts')))
    for (const [, kind, body] of readFileSync(
      new URL(file, folder),
      'utf8',
    ).matchAll(DEFINITIONS)) {
      const says = /^ {2}returns:/m.test(body)
      if (says !== kind.startsWith('internal') || !/^ {2}args/m.test(body))
        wrong.push(`${file}: ${kind}`)
    }
  assert.deepEqual(wrong, [])
})
