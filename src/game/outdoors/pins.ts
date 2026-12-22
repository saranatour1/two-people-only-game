import { useCallback } from 'react'

/** Pieces of the page that stay in front of a point in the town. */
export type Pin = {
  element: HTMLElement
  at: () => readonly [number, number, number]
  /** Waits at the edge of the picture while its point is outside. */
  stays: boolean
}
export const pins = new Map<string, Pin>()

/** Give the result to `ref`. The point is read again on every frame. */
export function usePin(id: string, at: Pin['at'], stays = false) {
  return useCallback(
    (element: HTMLElement | null) => {
      if (element) pins.set(id, { element, at, stays })
      return () => {
        pins.delete(id)
      }
    },
    [id, at, stays],
  )
}
