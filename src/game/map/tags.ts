import { meet } from '../ui/boxes.ts'
import type { Box } from '../ui/boxes.ts'
import type { Size, Spot } from './view.ts'

const GAP_BETWEEN_TAGS = 4
const TAG_SHIFTS = [0, -0.6, 0.6, -1.15, 1.15]
const TAG_POSITIONS = TAG_SHIFTS.flatMap((shift) => [
  { isLeft: false, shift },
  { isLeft: true, shift },
])

export type Way = (typeof TAG_POSITIONS)[number]

export function placeTag(
  point: Spot,
  size: Size,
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

export function waitAtEdge(
  { x, y }: Spot,
  size: Size,
  area: Box,
  taken: ReadonlyArray<Box>,
): { box: Box; toward: number } | null {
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
