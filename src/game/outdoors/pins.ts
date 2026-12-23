import { useCallback } from 'react'

/** Pieces of the page that stay in front of a point in the town. */
export type Pin = {
  element: HTMLElement
  at: () => readonly [number, number, number]
  /**
   * An `offer` waits at the edge of the picture while its point is outside. A
   * `tag` stands beside its point, wherever no other tag, no `token` and nothing
   * else is in the way.
   */
  kind?: 'offer' | 'tag' | 'token'
}
export const pins = new Map<string, Pin>()

/** Give the result to `ref`. The point is read again on every frame. */
export function usePin(id: string, at: Pin['at'], kind?: Pin['kind']) {
  return useCallback(
    (element: HTMLElement | null) => {
      if (element) pins.set(id, { element, at, kind })
      return () => {
        pins.delete(id)
      }
    },
    [id, at, kind],
  )
}

export type Box = { left: number; top: number; right: number; bottom: number }
const meet = (one: Box, two: Box) =>
  one.left < two.right &&
  two.left < one.right &&
  one.top < two.bottom &&
  two.top < one.bottom

/** Room between two tags. */
const GAP = 4
/** Up and down from its place, as parts of its height. The closest come first. */
const SHIFTS = [0, -0.6, 0.6, -1.1, 1.1]
const WAYS = SHIFTS.flatMap((shift) => [
  { isLeft: false, shift },
  { isLeft: true, shift },
])

export type Way = (typeof WAYS)[number]

/**
 * Where a tag goes: beside its point with its icon on it, or a bit higher or
 * lower. It keeps the way it had, so that nothing flickers while the map moves.
 * Null when there is no room at all.
 */
export function placeTag(
  point: { x: number; y: number },
  size: { width: number; height: number },
  taken: ReadonlyArray<Box>,
  before?: Way,
): { way: Way; box: Box } | null {
  const half = size.height / 2
  for (const way of before ? [before, ...WAYS] : WAYS) {
    const left = way.isLeft ? point.x + half - size.width : point.x - half
    const top = point.y - half + way.shift * size.height
    const box = {
      left,
      top,
      right: left + size.width,
      bottom: top + size.height,
    }
    const around = {
      left: left - GAP,
      top: top - GAP,
      right: box.right + GAP,
      bottom: box.bottom + GAP,
    }
    if (!taken.some((other) => meet(around, other))) return { way, box }
  }
  return null
}
