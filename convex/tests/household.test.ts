import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const PAST_THE_HELPERS = /db\s*\.(get|patch)\(\s*'households'|Doc<'households'>/

test('homes are read and changed with getHousehold and patchHousehold', () => {
  const wrong = ['../model/', '../lib/'].flatMap((folder) =>
    readdirSync(new URL(folder, import.meta.url))
      .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
      .filter((name) => !['household.ts', 'oldCopies.ts'].includes(name))
      .filter((name) =>
        PAST_THE_HELPERS.test(
          readFileSync(new URL(folder + name, import.meta.url), 'utf8'),
        ),
      ),
  )
  assert.deepEqual(wrong, [])
})
