import { isThing } from '../../../../convex/lib/kitchen.ts'
import type { ThingId } from '../../../../convex/lib/kitchen.ts'

const PREFIX = 'kitchen-'
const AND = '+'
export const MAX_ARMFUL = 6

export const itemOf = (id: ThingId) => PREFIX + id
export const armfulOf = (things: ReadonlyArray<ThingId>) =>
  things.length > 0 ? PREFIX + things.join(AND) : null
export function thingsIn(carrying: string | null | undefined): Array<ThingId> {
  if (!carrying?.startsWith(PREFIX)) return []
  const ids = carrying.slice(PREFIX.length).split(AND)
  return ids.every(isThing) ? ids : []
}
export function thingIn(carrying: string | null | undefined): ThingId | null {
  const things = thingsIn(carrying)
  return things.length === 1 ? things[0] : null
}
export const WIDTHS: Record<ThingId, number> = {
  egg: 0.08,
  milk: 0.1,
  butter: 0.13,
  cheese: 0.17,
  ham: 0.17,
  tomato: 0.1,
  bread: 0.26,
  noodles: 0.1,
  flour: 0.13,
  potato: 0.19,
  onion: 0.1,
  fish: 0.18,
  salmon: 0.18,
  sausage: 0.19,
  quark: 0.1,
  mushroom: 0.14,
  carrot: 0.2,
  apple: 0.16,
  rice: 0.1,
  lentils: 0.1,
  kraut: 0.1,
  beer: 0.07,
  wine: 0.08,
  plates: 0.25,
  cutlery: 0.09,
  glasses: 0.18,
  candle: 0.09,
}

export const MEAL = `${PREFIX}meal`
