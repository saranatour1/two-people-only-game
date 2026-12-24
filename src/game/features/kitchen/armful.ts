import type { ThingId } from '../../../../convex/lib/kitchen.ts'
import { WIDTHS } from './items.ts'

/** These need the tray from front to back. The rest stands in two rows. */
const NEEDS_WHOLE_TRAY: ReadonlyArray<ThingId> = ['plates', 'cutlery']
const ROW = 0.075
const GAP = 0.015
const RIM = 0.02
export const TRAY = { deep: 0.31, thick: 0.012 }
/** Wider than this and the arms do not go around it, so everything shrinks. */
const WIDEST_TRAY_M = 0.52

type Placed = { id: ThingId; x: number; z: number }

/** Where everything stands on a tray, and how wide the tray is, in metres. */
export function onTray(things: ReadonlyArray<ThingId>) {
  const loose = things
    .filter((id) => !NEEDS_WHOLE_TRAY.includes(id))
    .sort((one, other) => WIDTHS[other] - WIDTHS[one])
  const columns: Array<ReadonlyArray<ThingId>> = things
    .filter((id) => NEEDS_WHOLE_TRAY.includes(id))
    .map((id) => [id])
  // Things of about the same width share a column.
  for (let at = 0; at < loose.length; at += 2)
    columns.push(loose.slice(at, at + 2))
  const placed: Array<Placed> = []
  let x = RIM
  for (const column of columns) {
    const wide = Math.max(...column.map((id) => WIDTHS[id]))
    for (const [row, id] of column.entries())
      placed.push({
        id,
        x: x + wide / 2,
        z: column.length === 1 ? 0 : row === 0 ? -ROW : ROW,
      })
    x += wide + GAP
  }
  const full = x - GAP + RIM
  const scale = Math.min(1, WIDEST_TRAY_M / full)
  return {
    full,
    scale,
    wide: full * scale,
    placed: placed.map((one) => ({ ...one, x: one.x - full / 2 })),
  }
}
