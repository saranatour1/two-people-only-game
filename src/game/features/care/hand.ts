import { useSyncExternalStore } from 'react'
import type { Object3D } from 'three'
import type { Place } from '../../../../convex/lib/care'
import { FURNITURE } from '../../world/pet-places'
import type { Scene } from '../../world/pet-places'

/**
 * What passes between the pet in the flat, which moves on every frame, and the
 * hand that strokes it. Lives outside React for the same reason as `walker`.
 */
export const hand: {
  /** The pet's model, while it is in the flat. */
  body: Object3D | null
  /** Where it is, or lands in a moment. What a hand holds on to. */
  at: Scene
  /** Where it holds still, while either of you strokes it. */
  held: Scene | null
  /** Where your partner is, so that the camera does not look at their back. */
  partner: { x: number; z: number } | null
  /** Where to stroke it, in pixels from the corner of the window. */
  places: Partial<Record<Place, { x: number; y: number }>>
  /** How far from there still counts, in pixels. */
  reach: number
} = {
  body: null,
  at: { x: 0, z: 0, turn: 0 },
  held: null,
  partner: null,
  places: {},
  reach: 0,
}

/** The part of the pet that is under the mouse. */
export function placeAt(x: number, y: number): Place | null {
  let nearest: Place | null = null
  let best = hand.reach
  for (const [place, at] of Object.entries(hand.places)) {
    const away = Math.hypot(at.x - x, at.y - y)
    if (away >= best) continue
    best = away
    nearest = place as Place
  }
  return nearest
}

/** The place that the server keeps, with what is under it. */
export const heldScene = ({ on, ...at }: Scene): Scene =>
  // How high it is in there depends on the pet, which adds that itself.
  on === 'box'
    ? { ...at, on }
    : (FURNITURE.find((scene) => scene.on === on) ?? at)

/** How the pet feels about people right now. */
export type Bond = 'loves' | 'likes' | 'wary' | 'hates' | 'cross' | null
type Feels = {
  bond: Bond
  /** You see it from close by, where a bubble over its head is in the way. */
  isClose: boolean
}
let feels: Feels = { bond: null, isClose: false }
const watchers = new Set<() => void>()

export const bondNow = () => feels.bond
export function setFeels(next: Partial<Feels>) {
  const { bond = feels.bond, isClose = feels.isClose } = next
  if (bond === feels.bond && isClose === feels.isClose) return
  feels = { bond, isClose }
  watchers.forEach((tell) => tell())
}
export const useFeels = () =>
  useSyncExternalStore(
    (tell) => {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    () => feels,
  )
