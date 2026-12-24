import { useSyncExternalStore } from 'react'
import { walker } from '../world/walker'

type View = { x: number; z: number; turn: number }

/** Where you look at the town from, while you are not in it. */
let seenFrom: View | null = null
const watchers = new Set<() => void>()

export function lookFrom(view: View | null) {
  seenFrom = view
  watchers.forEach((tell) => tell())
}

/** Whoever sees the town: you at your window, or you in the street. */
export const watcher = (): View => seenFrom ?? walker

/** Whether you are looking out of a window. */
export const useLooksOut = () =>
  useSyncExternalStore(
    (tell) => {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    () => seenFrom !== null,
  )
