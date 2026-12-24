import { useSyncExternalStore } from 'react'
import type { Object3D, Vector3 } from 'three'
import type { Place } from '../../../../convex/lib/care'
import type { WishKind } from '../../../../convex/lib/favourite'
import { FURNITURE } from '../../world/pet-places'
import type { Scene } from '../../world/pet-places'
import type { Whose } from '../../world/touch'

export const PALM_THICKNESS_M = 0.026

type Work = {
  stroke: { place: Place; at: number } | null
  over?: number
  rubs?: number
  tube?: boolean
  paw?: boolean
  cloth?: number
}

export const hand: {
  body: Object3D | null
  head: Vector3 | null
  at: Scene
  held: Scene | null
  partner: { x: number; z: number } | null
  places: Partial<Record<Place, { x: number; y: number }>>
  reach: number
  mouse: { x: number; y: number } | null
  doing: Record<Whose, Work>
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

export const heldScene = ({ on, ...at }: Scene): Scene =>
  on === 'box'
    ? { ...at, on }
    : (FURNITURE.find((scene) => scene.on === on) ?? at)

export type Bond = 'loves' | 'likes' | 'wary' | 'hates' | 'cross' | null
type Feels = {
  bond: Bond
  isClose: boolean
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
