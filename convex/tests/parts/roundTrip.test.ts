import assert from 'node:assert/strict'
import { test } from 'node:test'
import { v } from 'convex/values'
import type { Validator } from 'convex/values'
import { home as air } from '../../lib/air.ts'
import { home as anger } from '../../lib/anger.ts'
import { home as bath } from '../../lib/bath.ts'
import { home as benefits } from '../../lib/benefits.ts'
import { home as bowling } from '../../lib/bowling.ts'
import { home as care } from '../../lib/care.ts'
import { home as death } from '../../lib/death.ts'
import { home as doner } from '../../lib/doner.ts'
import { home as drinks } from '../../lib/drinks.ts'
import { home as driving } from '../../lib/driving.ts'
import { home as family } from '../../lib/family.ts'
import { home as favourite } from '../../lib/favourite.ts'
import { home as fishing } from '../../lib/fishing.ts'
import { home as forum } from '../../lib/forum.ts'
import { home as heidepark } from '../../lib/heidepark.ts'
import { home as insurance } from '../../lib/insurance.ts'
import { home as kitchen } from '../../lib/kitchen.ts'
import { home as milestones } from '../../lib/milestones.ts'
import { home as museum } from '../../lib/museum.ts'
import { home as obsessions } from '../../lib/obsessions.ts'
import { home as offices } from '../../lib/offices.ts'
import { home as people } from '../../lib/people.ts'
import { home as players } from '../../lib/condition.ts'
import { home as police } from '../../lib/police.ts'
import { home as post } from '../../lib/post.ts'
import { home as racing } from '../../lib/racing.ts'
import { home as rental } from '../../lib/rental.ts'
import { home as settle } from '../../lib/settle.ts'
import { home as sleep } from '../../lib/sleep.ts'
import { home as store } from '../../lib/store.ts'
import { home as tax } from '../../lib/tax.ts'
import { home as tiergarten } from '../../lib/tiergarten.ts'
import { home as trash } from '../../lib/trash.ts'
import { home as trouble } from '../../lib/trouble.ts'
import { home as visits } from '../../lib/visits.ts'
import { home as walkies } from '../../lib/walkies.ts'
import { boxValidator } from '../../lib/box.ts'
import { clockValidator } from '../../lib/clock.ts'
import {
  bellValidator,
  deliveryValidator,
  needsValidator,
  petPlaceValidator,
  reactionValidator,
  tastesValidator,
} from '../../lib/things.ts'
import { PARTS } from '../../lib/parts/index.ts'
import type { PartName } from '../../lib/parts/index.ts'
import type { Part } from '../../lib/parts/part.ts'
import { fromRows, toRows } from '../../lib/parts/store.ts'
import { isSameValue } from './same.ts'
import { join, split } from '../../lib/parts/tables.ts'

const VALUES: Record<PartName, Validator<any, any, any>> = {
  bell: bellValidator,
  clock: clockValidator,
  deliveries: v.array(deliveryValidator),
  floorBox: boxValidator,
  inventory: v.record(v.string(), v.number()),
  lastReaction: reactionValidator,
  learned: v.array(v.string()),
  needs: needsValidator,
  petAt: petPlaceValidator,
  tastes: tastesValidator,
  air,
  anger,
  bath,
  benefits,
  bowling,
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
  racing,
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
      const placed = split(name, toRows(name, value))
      const rows = join(name, placed)
      assert.ok(
        isSameValue(value, fromRows(name, rows as never), part.forgets),
        JSON.stringify({ value, rows }),
      )
      const mixed = fromRows(name, join(name, placed.toReversed()) as never)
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
