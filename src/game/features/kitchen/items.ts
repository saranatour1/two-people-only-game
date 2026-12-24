import { isThing } from '../../../../convex/lib/kitchen'
import type { ThingId } from '../../../../convex/lib/kitchen'

const PREFIX = 'kitchen-'

export const itemOf = (id: ThingId) => PREFIX + id
/** What a kitchen thing in somebody's hands is, if it is one. */
export function thingIn(carrying: string | null | undefined): ThingId | null {
  if (!carrying?.startsWith(PREFIX)) return null
  const id = carrying.slice(PREFIX.length)
  return isThing(id) ? id : null
}
/** How far apart the hands are, in metres. */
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
  beer: 0.07,
  wine: 0.08,
  plates: 0.25,
  cutlery: 0.09,
  glasses: 0.18,
  candle: 0.09,
}

/** The pan, with what was cooked in it. */
export const MEAL = `${PREFIX}meal`
