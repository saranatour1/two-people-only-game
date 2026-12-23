import { useSyncExternalStore } from 'react'
import type { Object3D } from 'three'
import type { Place } from '../../../../convex/lib/care'

/**
 * What passes between the pet in the flat, which moves on every frame, and the
 * hand that strokes it. Lives outside React for the same reason as `walker`.
 */
export const hand: {
  /** The pet's model, while it is in the flat. */
  body: Object3D | null
  /** Being stroked by either of you, so it stays where it is. */
  stays: boolean
  /** Where to stroke it, in pixels from the corner of the window. */
  places: Partial<Record<Place, { x: number; y: number }>>
  /** How far from there still counts, in pixels. */
  reach: number
} = { body: null, stays: false, places: {}, reach: 0 }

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

/** How the pet feels about people right now. */
export type Bond = 'petted' | 'cross' | null
let bond: Bond = null
const watchers = new Set<() => void>()

export const bondNow = () => bond
export function setBond(next: Bond) {
  if (bond === next) return
  bond = next
  watchers.forEach((tell) => tell())
}
export const useBond = () =>
  useSyncExternalStore((tell) => {
    watchers.add(tell)
    return () => watchers.delete(tell)
  }, bondNow)
