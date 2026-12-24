import { CATCHES } from '../../../../convex/lib/fishing.ts'
import type { Catch, CatchId } from '../../../../convex/lib/fishing.ts'

/** What you hold up is a small, a middling or a big one, for your partner too. */
export const SIZES = [0, 1, 2] as const
type Size = (typeof SIZES)[number]

export const itemOf = (id: CatchId, size: Size) => `fish-${id}-${size}`

export function itemFor({ kind, cm }: Catch) {
  const [least, most] = CATCHES[kind].cm
  const share = most > least ? (cm - least) / (most - least) : 0
  return itemOf(kind, share < 0.25 ? 0 : share < 0.6 ? 1 : 2)
}

/** In metres. Nobody could see a real minnow in somebody's hands. */
export function longOf(id: CatchId, size: Size) {
  const [least, most] = CATCHES[id].cm
  const cm = least + (most - least) * [0.12, 0.42, 0.85][size]
  return Math.min(1.35, 0.1 + cm / 100)
}
/** How far apart the hands are that hold it. */
export const widthOf = (id: CatchId, size: Size) =>
  Math.min(0.42, Math.max(0.16, longOf(id, size) * 0.5))
