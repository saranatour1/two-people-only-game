import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Validator } from 'convex/values'
import { home as bath } from '../bath.ts'
import { PARTS } from './index.ts'
import type { PartName } from './index.ts'
import type { Part } from './part.ts'
import { fromRows, isSameValue, toRows } from './store.ts'

const VALUES: Record<PartName, Validator<any, any, any>> = { bath }

const numbersFrom = (seed: number) => () => {
  seed = (seed * 48_271) % 2_147_483_647
  return seed / 2_147_483_647
}

function valueFor(kind: any, random: () => number): unknown {
  const some = () => Math.floor(random() * 3)
  const word = () => `w${Math.floor(random() * 1e6)}`
  switch (kind.kind) {
    case 'object':
      return Object.fromEntries(
        Object.entries<any>(kind.fields)
          .filter(([, one]) => one.isOptional !== 'optional' || random() < 0.7)
          .map(([name, one]) => [name, valueFor(one, random)]),
      )
    case 'record':
      return Object.fromEntries(
        Array.from({ length: some() }, () => [
          valueFor(kind.key, random),
          valueFor(kind.value, random),
        ]),
      )
    case 'array':
      return Array.from({ length: some() }, () =>
        valueFor(kind.element, random),
      )
    case 'union':
      return valueFor(
        kind.members[Math.floor(random() * kind.members.length)],
        random,
      )
    case 'literal':
      return kind.value
    case 'float64':
      return Math.floor(random() * 1000)
    case 'boolean':
      return random() < 0.5
    case 'null':
      return null
    default:
      return word()
  }
}

const withoutOrderOfWords = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    const all = value.map(withoutOrderOfWords)
    return all.every((one) => typeof one === 'string') ? all.sort() : all
  }
  return value && typeof value === 'object'
    ? Object.fromEntries(
        Object.entries(value).map(([key, one]) => [
          key,
          withoutOrderOfWords(one),
        ]),
      )
    : value
}

test('no two parts have the same kind of row', () => {
  const kinds = Object.values<Part>(PARTS).flatMap((part) =>
    Object.keys(part.kinds),
  )
  assert.deepEqual(kinds, [...new Set([...kinds])])
  assert.ok(!kinds.includes('online') && !kinds.includes('bedtime'))
})

for (const [name, part] of Object.entries(PARTS) as Array<[PartName, Part]>)
  test(`every ${name} is the same after it went into rows and back`, () => {
    const random = numbersFrom(7)
    for (let time = 0; time < 300; time++) {
      const value = valueFor(VALUES[name], random)
      const rows = toRows(part, value)
      assert.ok(
        isSameValue(value, fromRows(part, rows as never), part.forgets),
        JSON.stringify({ value, rows }),
      )
      const mixed = fromRows(part, rows.toReversed() as never)
      assert.ok(
        isSameValue(
          withoutOrderOfWords(value),
          withoutOrderOfWords(mixed),
          part.forgets,
        ),
        `the order of rows matters: ${JSON.stringify({ value, rows })}`,
      )
    }
  })
