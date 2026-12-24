import { useSyncExternalStore } from 'react'
import type { Look, OutfitId } from '../../../../convex/lib/look'

export type Thing =
  | { kind: 'outfit'; id: OutfitId }
  | { kind: 'shoes'; id: NonNullable<Look['shoes']> }
export const isSame = (one: Thing | null, other: Thing | null) =>
  one?.kind === other?.kind && one?.id === other?.id

export const closet: {
  ajar: number
  over: Thing | null
  thingAt: ((x: number, y: number) => Thing | null) | null
} = { ajar: 0, over: null, thingAt: null }

let isOpen = false
const watchers = new Set<() => void>()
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
