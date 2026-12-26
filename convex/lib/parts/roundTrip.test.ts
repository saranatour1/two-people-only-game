import assert from 'node:assert/strict'
import { test } from 'node:test'
import { v } from 'convex/values'
import type { Validator } from 'convex/values'
import { home as air } from '../air.ts'
import { home as anger } from '../anger.ts'
import { home as bath } from '../bath.ts'
import { home as benefits } from '../benefits.ts'
import { home as care } from '../care.ts'
import { home as death } from '../death.ts'
import { home as doner } from '../doner.ts'
import { home as drinks } from '../drinks.ts'
import { home as driving } from '../driving.ts'
import { home as family } from '../family.ts'
import { home as favourite } from '../favourite.ts'
import { home as fishing } from '../fishing.ts'
import { home as forum } from '../forum.ts'
import { home as heidepark } from '../heidepark.ts'
import { home as insurance } from '../insurance.ts'
import { home as kitchen } from '../kitchen.ts'
import { home as milestones } from '../milestones.ts'
import { home as museum } from '../museum.ts'
import { home as obsessions } from '../obsessions.ts'
import { home as offices } from '../offices.ts'
import { home as people } from '../people.ts'
import { home as players } from '../condition.ts'
import { home as police } from '../police.ts'
import { home as post } from '../post.ts'
import { home as rental } from '../rental.ts'
import { home as settle } from '../settle.ts'
import { home as sleep } from '../sleep.ts'
import { home as store } from '../store.ts'
import { home as tax } from '../tax.ts'
import { home as tiergarten } from '../tiergarten.ts'
import { home as trash } from '../trash.ts'
import { home as trouble } from '../trouble.ts'
import { home as visits } from '../visits.ts'
import { home as walkies } from '../walkies.ts'
import { boxValidator } from '../box.ts'
import { clockValidator } from '../clock.ts'
import {
  bellValidator,
  deliveryValidator,
  needsValidator,
  petPlaceValidator,
  reactionValidator,
  tastesValidator,
} from '../things.ts'
import { PARTS } from './index.ts'
import type { PartName } from './index.ts'
import type { Part } from './part.ts'
import { fromRows, isSameValue, toRows } from './store.ts'

const VALUES: Record<PartName, Validator<any, any, any>> = {
  bell: bellValidator,
  clock: clockValidator,
  deliveries: v.array(deliveryValidator),
  floorBox: boxValidator,
  inventory: v.record(v.string(), v.number()),
  lastReaction: reactionValidator,
  learned: v.array(v.string()),
  mat: v.object({ fromFlat: v.number() }),
  needs: needsValidator,
  petAt: petPlaceValidator,
  tastes: tastesValidator,
  air,
  anger,
  bath,
  benefits,
  care,
  death,
  doner,
  drinks,
  driving,
  family,
  favourite,
  fishing,
  forum,
  heidepark,
  insurance,
  kitchen,
  milestones,
  museum,
  obsessions,
  offices,
  people,
  players,
  police,
  post,
  rental,
  settle,
  sleep,
  store,
  tax,
  tiergarten,
  trash,
  trouble,
  visits,
  walkies,
}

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

for (const [name, part] of Object.entries(PARTS) as Array<[PartName, Part]>)
  test(`every ${name} is the same after it went into rows and back`, () => {
    const random = numbersFrom(7)
    for (let time = 0; time < 300; time++) {
      const value = valueFor(VALUES[name], random)
      const rows = toRows(name, value)
      assert.ok(
        isSameValue(value, fromRows(name, rows as never), part.forgets),
        JSON.stringify({ value, rows }),
      )
      const mixed = fromRows(name, rows.toReversed() as never)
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
