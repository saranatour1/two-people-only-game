import { useSyncExternalStore } from 'react'
import { walker } from '../world/walker'

type View = { x: number; z: number; turn: number }

let seenFrom: View | null = null
const watchers = new Set<() => void>()

export function lookFrom(view: View | null) {
  seenFrom = view
  watchers.forEach((tell) => tell())
}

export const watcher = (): View => seenFrom ?? walker

export const useLooksOut = () =>
  useSyncExternalStore(
    (tell) => {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    () => seenFrom !== null,
  )
