import { useCallback } from 'react'

export type Pin = {
  element: HTMLElement
  at: () => readonly [number, number, number]
}
export const pins = new Map<string, Pin>()

export function usePin(id: string, at: Pin['at']) {
  return useCallback(
    (element: HTMLElement | null) => {
      if (element) pins.set(id, { element, at })
      return () => {
        pins.delete(id)
      }
    },
    [id, at],
  )
}
