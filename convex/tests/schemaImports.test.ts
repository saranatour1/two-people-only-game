import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const convex = new URL('../', import.meta.url)

const LOADED_AFTER_SCHEMA = [
  'schema.ts',
  'lib/players.ts',
  'lib/residents.ts',
  'lib/features.ts',
].map((file) => new URL(file, convex).href)

const importsOf = (file: string) =>
  [
    ...readFileSync(new URL(file), 'utf8').matchAll(
      /^(?:import|export)\s+(?!type\b)[^'"]*?from '(\.[^']+)'/gm,
    ),
  ]
    .map(([, path]) => new URL(path.replace(/(\.ts)?$/, '.ts'), file).href)
    .filter((path) => !path.includes('/_generated/'))

test('files that the schema imports never import what loads after it', () => {
  const schema = new URL('schema.ts', convex).href
  const seen = new Set<string>()
  const follow = (file: string) => {
    for (const next of importsOf(file)) {
      assert.ok(
        !LOADED_AFTER_SCHEMA.includes(next),
        `${file} must not import ${next}`,
      )
      if (seen.has(next)) continue
      seen.add(next)
      follow(next)
    }
  }
  follow(schema)
  assert.ok(seen.size > 30)
})
