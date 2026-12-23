import { CAFE } from '../../../../convex/lib/walkies'
import { isFloor } from '../../../../convex/lib/museum'
import type { Place } from '../../world/levels'
import type { Seat } from '../../world/seats'
import { ENTRANCE } from '../museum/places'
import { TIMETABLE, WORK_DOOR } from '../offices/places'
import { placeBeside } from './steer'

/** Benches of the town that stand free, and the way they face. */
const BENCHES = [
  { x: 41.4, z: 37.8, turn: 0 },
  { x: 48.7, z: 36.2, turn: 0.2 },
  { x: -19.4, z: 37.4, turn: -1.47 },
  { x: -19.6, z: 34, turn: -1.57 },
  { x: -37.9, z: 68, turn: -2.02 },
  { x: -38.5, z: 71.5, turn: -2.01 },
  { x: -48.4, z: 76.1, turn: 2.95 },
  { x: -51.7, z: 74.5, turn: 3.14 },
  { x: 34.4, z: 105.3, turn: 2.95 },
  { x: -30.3, z: 140.7, turn: 0.59 },
] as const

/** Room for two on each. */
export const BENCH_SEATS: ReadonlyArray<Seat> = BENCHES.flatMap(
  (bench, index) =>
    [0.28, -0.28].map((side, half): Seat => ({
      id: `bench-${index}-${half}`,
      place: 'town',
      group: `bench-${index}`,
      pose: 'sit',
      ...placeBeside(bench, side, 0.11),
      turn: bench.turn,
      y: 0.22,
      leave: [0.95, 1.4, 2].map((ahead) => placeBeside(bench, side, ahead)),
    })),
)
export const BENCH_SPOTS = BENCHES.map((bench, index) => ({
  group: `bench-${index}`,
  ...placeBeside(bench, 0, 0.5),
}))
export { CAFE }

type Door = { x: number; z: number; turn: number }
const besideDoor = (door: Door, side: number, ahead: number): Door => ({
  ...placeBeside(door, side, ahead),
  turn: door.turn,
})
const AT_MUSEUM = besideDoor(ENTRANCE, 1.8, 1.4)
const WAITS_AT: Partial<Record<Place, Door>> = {
  store: { x: -327.4, z: 225.4, turn: Math.PI },
  'permit-office': besideDoor(TIMETABLE, 1.6, 1.2),
  'work-office': besideDoor(WORK_DOOR, 1.6, 1.2),
}
/** Beside which door in town a pet on the lead has to wait, if it has to. */
export const waitsAt = (place: Place | null | undefined) =>
  place && isFloor(place) ? AT_MUSEUM : ((place && WAITS_AT[place]) ?? null)

/** The hook with the lead, beside the front door. */
export const HOOK = { x: -6.93, y: 1.45, z: 3.12 } as const
