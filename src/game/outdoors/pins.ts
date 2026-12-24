import { useCallback } from 'react'
import { meet } from '../ui/boxes.ts'
import type { Box } from '../ui/boxes.ts'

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
  /** A tag that waits at the edge while its point is outside, with an arrow. */
  stays?: boolean
}
export const pins = new Map<string, Pin>()

/** Give the result to `ref`. The point is read again on every frame. */
export function usePin(
  id: string,
  at: Pin['at'],
  kind?: Pin['kind'],
  stays?: boolean,
) {
  return useCallback(
    (element: HTMLElement | null) => {
      if (element) pins.set(id, { element, at, kind, stays })
      return () => {
        pins.delete(id)
      }
    },
    [id, at, kind, stays],
  )
}

/** Room between two tags. */
const GAP_BETWEEN_TAGS = 4
/** Up and down from its place, as parts of its height. The closest come first. */
const TAG_SHIFTS = [0, -0.6, 0.6, -1.15, 1.15]
const TAG_POSITIONS = TAG_SHIFTS.flatMap((shift) => [
  { isLeft: false, shift },
  { isLeft: true, shift },
])

export type Way = (typeof TAG_POSITIONS)[number]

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
  for (const way of before ? [before, ...TAG_POSITIONS] : TAG_POSITIONS) {
    const left = way.isLeft ? point.x + half - size.width : point.x - half
    const top = point.y - half + way.shift * size.height
    const box = {
      left,
      top,
      right: left + size.width,
      bottom: top + size.height,
    }
    const around = {
      left: left - GAP_BETWEEN_TAGS,
      top: top - GAP_BETWEEN_TAGS,
      right: box.right + GAP_BETWEEN_TAGS,
      bottom: box.bottom + GAP_BETWEEN_TAGS,
    }
    if (!taken.some((other) => meet(around, other))) return { way, box }
  }
  return null
}

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value))

/**
 * Where a tag waits whose point is outside `area`: at the edge closest to it,
 * clear of the others there. `toward` is which way to go, in degrees clockwise
 * from the right. Null when that edge is full.
 */
export function waitAtEdge(
  at: { x: number; y: number; behind: boolean },
  size: { width: number; height: number },
  area: Box,
  taken: ReadonlyArray<Box>,
): { box: Box; toward: number } | null {
  let { x, y } = at
  if (at.behind) {
    // Only the direction counts, so it leads out of the picture.
    const middle = (area.left + area.right) / 2
    const centre = (area.top + area.bottom) / 2
    const far =
      (area.right + area.bottom) / (Math.hypot(x - middle, y - centre) || 1)
    x = middle + (x - middle) * far
    y = centre + (y - centre) * far
  }
  const left = clamp(x - size.width / 2, area.left, area.right - size.width)
  const start = clamp(y - size.height / 2, area.top, area.bottom - size.height)
  const row = size.height + GAP_BETWEEN_TAGS
  const rows = Math.ceil((area.bottom - area.top) / row)
  for (let count = 0; count <= rows; count++)
    for (const top of [start - count * row, start + count * row]) {
      const box = {
        left,
        top,
        right: left + size.width,
        bottom: top + size.height,
      }
      if (top < area.top || box.bottom > area.bottom) continue
      if (taken.some((other) => meet(box, other))) continue
      const turn = Math.atan2(
        y - (top + size.height / 2),
        x - (left + size.width / 2),
      )
      return { box, toward: (turn * 180) / Math.PI }
    }
  return null
}
