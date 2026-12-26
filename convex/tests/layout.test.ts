import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const convex = new URL('../', import.meta.url)
const READ_BY_CONVEX = [
  'auth.ts',
  'auth.config.ts',
  'convex.config.ts',
  'crons.ts',
  'http.ts',
  'migrations.ts',
  'schema.ts',
]
const DEFINITION =
  /= (query|mutation|action|internalQuery|internalMutation|internalAction)\(\{/

const filesIn = (folder: string) =>
  readdirSync(new URL(folder, convex)).filter((name) => name.endsWith('.ts'))
const read = (file: string) => readFileSync(new URL(file, convex), 'utf8')
const namesIn = (list = '') =>
  list
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
    .sort()

test('api/ hands on every public function of model/ and does nothing else', () => {
  const withPublic = filesIn('model/').filter((file) =>
    /^export const \w+Api = \{/m.test(read(`model/${file}`)),
  )
  assert.deepEqual(filesIn('api/'), withPublic)
  for (const file of withPublic) {
    const name = file.replace('.ts', '')
    const [, given] =
      new RegExp(`^export const ${name}Api = \\{([^}]*)\\}`, 'm').exec(
        read(`model/${file}`),
      ) ?? []
    const [, handedOn] =
      new RegExp(
        `^import \\{ ${name}Api \\} from '../model/${name}'\\s+export const \\{([^}]*)\\} =\\s+${name}Api\\s+$`,
      ).exec(read(`api/${file}`)) ?? []
    assert.ok(namesIn(given).length > 0, file)
    assert.deepEqual(namesIn(handedOn), namesIn(given), file)
  }
})

test('public functions leave model/ only inside its Api object', () => {
  for (const file of filesIn('model/'))
    assert.doesNotMatch(
      read(`model/${file}`),
      /^export const \w+ = (query|mutation|action|homeQuery)\(/m,
      file,
    )
})

test('functions are written in model/ and nowhere else', () => {
  const elsewhere = [
    ...filesIn('./').filter((file) => !READ_BY_CONVEX.includes(file)),
    ...filesIn('lib/').map((file) => `lib/${file}`),
  ]
  for (const file of elsewhere)
    assert.doesNotMatch(read(file), DEFINITION, file)
})
