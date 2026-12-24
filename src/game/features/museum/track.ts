import {
  WAITING_IN_HOUSE,
  HOME_LANE_FIELDS,
  RING_FIELDS,
} from '../../../../convex/lib/museum.ts'
import type { Move } from '../../../../convex/lib/museum.ts'
import { BOARD } from './places.ts'

/** The board is seven fields wide and seven deep. */
const CELL = BOARD.size / 7.6

/** Once around the cross, from where the first side comes in. */
const RING_CELLS: ReadonlyArray<readonly [number, number]> = (() => {
  // A quarter of the way, which the other three repeat a quarter turn on.
  const quarter = [
    [2, 6],
    [2, 5],
    [2, 4],
    [1, 4],
    [0, 4],
    [0, 3],
  ] as const
  const turned = ([x, z]: readonly [number, number]) => [6 - z, x] as const
  const cells: Array<readonly [number, number]> = [...quarter]
  for (let at = quarter.length; at < RING_FIELDS; at++)
    cells.push(turned(cells[at - quarter.length]))
  return cells
})()
const LANE_CELLS = [
  [3, 5],
  [3, 4],
] as const
const HOUSE_CELLS = [
  [0, 6],
  [1, 5.75],
] as const

/** The second side sits across from the first and sees it the other way round. */
const across = ([x, z]: readonly [number, number], side: number) =>
  side ? ([6 - x, 6 - z] as const) : ([x, z] as const)
const place = ([x, z]: readonly [number, number]) => ({
  x: (x - 3) * CELL,
  z: (z - 3) * CELL,
})

/** Where a piece stands, in metres from the middle of the board. */
export function placeOf(side: number, piece: number, step: number) {
  if (step === WAITING_IN_HOUSE) return place(across(HOUSE_CELLS[piece], side))
  if (step >= RING_FIELDS)
    return place(across(LANE_CELLS[step - RING_FIELDS], side))
  return place(across(RING_CELLS[step], side))
}

/** Every field a piece touches on its way, one after the other. */
export function wayOf(from: number, to: number): Array<number> {
  if (from === WAITING_IN_HOUSE || to === WAITING_IN_HOUSE) return [from, to]
  const way = Math.sign(to - from)
  return Array.from(
    { length: Math.abs(to - from) + 1 },
    (_, index) => from + index * way,
  )
}

export const FIELDS = RING_CELLS.map(place)
export const LANES = [0, 1].map((side) =>
  Array.from({ length: HOME_LANE_FIELDS }, (_, index) =>
    placeOf(side, 0, RING_FIELDS + index),
  ),
)
export const HOUSES = [0, 1].map((side) =>
  HOUSE_CELLS.map((_, piece) => placeOf(side, piece, WAITING_IN_HOUSE)),
)

/** What a move does, in words. `own` is where your pieces stand before it. */
export function describe(
  { piece, from, to, kicks }: Move,
  own: ReadonlyArray<number>,
  them: string,
) {
  const kick = kicks ? `kick ${them} out` : null
  if (from === WAITING_IN_HOUSE)
    return kick ? `Bring a piece in and ${kick}` : 'Bring a piece in'
  const what =
    to < from
      ? `go back and ${kick}`
      : (kick ?? (to >= RING_FIELDS ? 'go home' : `go ${to - from} on`))
  const others = own.filter(
    (step, index) => index !== piece && step !== WAITING_IN_HOUSE,
  )
  if (!others.length) return what[0].toUpperCase() + what.slice(1)
  return `${from > Math.max(...others) ? 'Front' : 'Back'} piece: ${what}`
}
