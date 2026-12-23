import { useSyncExternalStore } from 'react'
import type { Look, OutfitId } from '../../../../convex/lib/look'

/** Something in the closet that a click puts on. */
export type Thing =
  | { kind: 'outfit'; id: OutfitId }
  | { kind: 'shoes'; id: NonNullable<Look['shoes']> }
export const isSame = (one: Thing | null, other: Thing | null) =>
  one?.kind === other?.kind && one?.id === other?.id

/** What changes on every frame, or is only needed when the mouse moves. */
export const closet: {
  /** How far open the doors are, from 0 to 1. */
  ajar: number
  /** What the mouse is on. */
  over: Thing | null
  /** What is at a place in the window. Null while you are not at the closet. */
  thingAt: ((x: number, y: number) => Thing | null) | null
} = { ajar: 0, over: null, thingAt: null }

let isOpen = false
const watchers = new Set<() => void>()
/** Whether somebody stands at it. The doors follow. */
export function setOpen(next: boolean) {
  if (next === isOpen) return
  isOpen = next
  watchers.forEach((tell) => tell())
}
export const useIsOpen = () =>
  useSyncExternalStore(
    (tell) => {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    () => isOpen,
  )
