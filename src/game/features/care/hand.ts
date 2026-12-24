import { useSyncExternalStore } from 'react'
import type { Object3D, Vector3 } from 'three'
import type { Place } from '../../../../convex/lib/care'
import type { WishKind } from '../../../../convex/lib/favourite'
import { FURNITURE } from '../../world/pet-places'
import type { Scene } from '../../world/pet-places'
import type { Whose } from '../../world/touch'

/** A palm is this thick, in metres. */
export const PALM_THICKNESS_M = 0.026

/** What a hand does to the pet. */
type Work = {
  /** The last stroke over a part of it, and when that began, in browser time. */
  stroke: { place: Place; at: number } | null
  /** How far above the fur it stays, in metres, with a shower head in it. */
  over?: number
  /** How far it rubs round and round on the way, in metres. */
  rubs?: number
  /** It holds a cream tube in front of its mouth instead. */
  tube?: boolean
  /** It is held out for the pet's paw. */
  paw?: boolean
  /** How thick the cloth is that it rubs with, in metres. */
  cloth?: number
}

/**
 * What passes between the pet in the flat, which moves on every frame, and the
 * hand that strokes it. Lives outside React for the same reason as `walker`.
 */
export const hand: {
  /** The pet's model, while it is in the flat. */
  body: Object3D | null
  /** Where its head is in the room, for people who look at it. */
  head: Vector3 | null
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
  /** Where the mouse is, in pixels, while you see the pet from close by. */
  mouse: { x: number; y: number } | null
  /** What each of you does to it. */
  doing: Record<Whose, Work>
  /** Who is angry at it. See features/anger. */
  angry: Record<Whose, boolean>
} = {
  body: null,
  head: null,
  at: { x: 0, z: 0, turn: 0 },
  held: null,
  partner: null,
  places: {},
  reach: 0,
  mouse: null,
  doing: { own: { stroke: null }, partner: { stroke: null } },
  angry: { own: false, partner: false },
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
  /** What it asks for right now. */
  wish: WishKind | null
}
let feels: Feels = { bond: null, isClose: false, wish: null }
const watchers = new Set<() => void>()

export const bondNow = () => feels.bond
export const isClose = () => feels.isClose
export function setFeels(next: Partial<Feels>) {
  const { bond, isClose, wish } = { ...feels, ...next }
  if (bond === feels.bond && isClose === feels.isClose && wish === feels.wish)
    return
  feels = { bond, isClose, wish }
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
