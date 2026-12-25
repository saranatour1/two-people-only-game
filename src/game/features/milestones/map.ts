import type { Milestone } from '../../../../convex/lib/milestones.ts'

const NARROWEST_PLACE = 165
const LARGEST_SPOT = 144
const HEADING = 84
const ROW_GAP = 100
const REGION_END = 16
const STAGGER = 14
const BEND = 58

export type Group = Milestone['group']
export type Stop = { id: string; x: number; y: number }
export type Region = { group: Group; top: number; bottom: number }
export type Layout = {
  spot: number
  place: number
  height: number
  stops: ReadonlyArray<Stop>
  regions: ReadonlyArray<Region>
}

export function layOut(
  milestones: ReadonlyArray<Pick<Milestone, 'id' | 'group'>>,
  width: number,
): Layout {
  const columns = Math.min(5, Math.max(2, Math.floor(width / NARROWEST_PLACE)))
  const place = width / columns
  const spot = Math.min(LARGEST_SPOT, place * 0.74)
  const stops: Array<Stop> = []
  const regions: Array<Region> = []
  let y = 0
  let row = 0
  for (const group of new Set(milestones.map((one) => one.group))) {
    const top = y
    const members = milestones.filter((one) => one.group === group)
    y += HEADING
    for (let from = 0; from < members.length; from += columns) {
      const inRow = members.slice(from, from + columns)
      const backwards = row++ % 2 === 1
      inRow.forEach(({ id }, index) => {
        const column = backwards ? inRow.length - 1 - index : index
        stops.push({
          id,
          x: ((column + 0.5) * width) / inRow.length,
          y: y + spot / 2 + (column % 2) * STAGGER,
        })
      })
      y += spot + ROW_GAP + STAGGER
    }
    y += REGION_END
    regions.push({ group, top, bottom: y })
  }
  return { spot, place, height: y, stops, regions }
}

export function pathThrough(stops: ReadonlyArray<Stop>, width: number) {
  return stops
    .map(({ x, y }, index) => {
      const last = stops[index - 1]
      if (!last) return `M${x} ${y}`
      if (Math.abs(y - last.y) <= STAGGER) {
        const middle = (x + last.x) / 2
        return `C${middle} ${last.y} ${middle} ${y} ${x} ${y}`
      }
      if (Math.abs(x - last.x) < BEND) {
        const out = x < width / 2 ? -BEND : BEND
        return `C${last.x + out} ${last.y} ${x + out} ${y} ${x} ${y}`
      }
      const middle = (y + last.y) / 2
      return `C${last.x} ${middle} ${x} ${middle} ${x} ${y}`
    })
    .join('')
}
