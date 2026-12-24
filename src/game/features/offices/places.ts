import type { OfficeId } from '../../../../convex/lib/offices'
import type { Seat } from '../../world/seats'

export const WORK_DOOR = { x: -336.5, z: 206.1, turn: -0.119 }
export const TIMETABLE = { x: -585.8, z: 256.6, turn: -1.83 }

const inFront = (
  { x, z, turn }: { x: number; z: number; turn: number },
  by: number,
) => ({ x: x + Math.sin(turn) * by, z: z + Math.cos(turn) * by, turn })

export const OUTSIDE: Record<OfficeId, { x: number; z: number; turn: number }> =
  {
    work: inFront(WORK_DOOR, 4.5),
    permit: inFront(TIMETABLE, 3),
  }

export const PLACE = { permit: 'permit-office', work: 'work-office' } as const

export const COUNTER = { x: 2.9, z: -1.25 }
export const CLERK = { x: 2.9, z: -2.75 }
export const MACHINE = { x: -4.6, z: 1.6 }
export const TABLE = { x: 0.4, z: 1.3 }
export const CORNER = { x: -3.6, z: -2.95 }
export const BOXES = { x: -0.9, z: -3.3 }
export const DOOR = { x: -4.9, z: 2.8 }

const CHAIRS = [-1.35, -0.4, 0.55]
export const CHAIR_X = -4.55
export const chairs = CHAIRS

export const SEATS: ReadonlyArray<Seat> = (['permit', 'work'] as const).flatMap(
  (office) =>
    CHAIRS.map((z, index): Seat => ({
      id: `${office}-chair-${index}`,
      place: PLACE[office],
      group: 'waiting',
      pose: 'sit',
      x: CHAIR_X + 0.17,
      z,
      turn: Math.PI / 2,
      y: 0.07,
      leave: [{ x: -3.75, z }],
    })),
)
