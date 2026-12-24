import { walker } from '../world/walker'

type Spot = { readonly x: number; readonly z: number }

/** Whoever is talking to you. It changes every frame, so not state. */
let talking: Spot | null = null

export const talkTo = (someone: Spot) => {
  talking = someone
}
export const stopTalkingTo = (someone: Spot) => {
  if (talking === someone) talking = null
}

/** From here you see their face past your own back. */
const TURNS_VIEW_ASIDE = 0.6

/**
 * How far the view has to turn to see whoever is talking to you, or 0 when it
 * sees them already.
 */
export function turnToSeeTalker(yaw: number): number {
  if (!talking) return 0
  const towards = Math.atan2(talking.x - walker.x, talking.z - walker.z)
  const off = Math.atan2(Math.sin(yaw - towards), Math.cos(yaw - towards))
  const aside = off < 0 ? -TURNS_VIEW_ASIDE : TURNS_VIEW_ASIDE
  return Math.abs(off) > TURNS_VIEW_ASIDE &&
    Math.abs(off) < TURNS_VIEW_ASIDE * 1.6
    ? 0
    : aside - off
}
