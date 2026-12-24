import { drunkOf } from '../../../../convex/lib/drinks'
import type { Drinker } from '../../../../convex/lib/drinks'
import { serverNow } from '../../clock'
import { calm } from '../moves/poses'
import { slowed, strayAt, tiltAt } from './sway'

/**
 * How drunk the two of you are right now. Read on every frame, so it lives
 * outside React, like `walker`.
 */
type Who = 'own' | 'partner'
const had: Record<Who, Drinker | undefined> = {
  own: undefined,
  partner: undefined,
}
/** What the screen shows, which takes a few seconds to catch up. */
const shown = {
  own: { share: 0, at: 0 },
  partner: { share: 0, at: 0 },
}
const CREEPS = 0.5

export function setDrinker(who: Who, drinker: Drinker | undefined) {
  had[who] = drinker
}

/** From 0 for sober to 1. It creeps up on you after a drink. */
export function drunkNow(who: Who) {
  const now = performance.now()
  const is = shown[who]
  const seconds = (now - is.at) / 1_000
  is.at = now
  const goal = drunkOf(had[who], serverNow())
  is.share += (goal - is.share) * (1 - Math.exp(-CREEPS * seconds))
  if (is.share < 0.002) is.share = 0
  return is.share
}

/** How a drunk player walks. It only wobbles if the browser lets things move. */
export function staggerNow() {
  const share = drunkNow('own')
  return {
    pace: slowed(share),
    stray: share && !calm() ? strayAt(performance.now() / 1_000, share) : 0,
  }
}

/** How far your own picture tilts, in radians. */
export function pictureTilt() {
  const share = drunkNow('own')
  return share && !calm() ? tiltAt(performance.now() / 1_000, share) : 0
}
