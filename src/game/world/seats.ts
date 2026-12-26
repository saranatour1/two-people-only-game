import type { Place } from './levels'

export type Seat = {
  id: string
  place: Place
  group: string
  pose: 'sit' | 'lie'
  x: number
  z: number
  turn: number
  y: number
  leave: ReadonlyArray<{ x: number; z: number }>
  side?: 0 | 1
}

export const SEATS: ReadonlyArray<Seat> = [
  ...([0, 1] as const).map((side): Seat => ({
    id: `sofa-${side}`,
    place: 'flat',
    group: 'sofa',
    pose: 'sit',
    x: 0.98,
    z: side ? 2.7 : 1.9,
    turn: Math.PI / 2,
    y: 0.06,
    leave: [{ x: 1.72, z: side ? 2.75 : 1.85 }],
  })),
  ...([0, 1] as const).map((side): Seat => ({
    id: `bed-${side}`,
    place: 'flat',
    group: 'bed',
    pose: 'lie',
    x: side ? -5.69 : -6.51,
    z: -3.85,
    turn: 0,
    y: 0.56,
    leave: side
      ? [{ x: -4.95, z: -3.3 }]
      : [
          { x: -5.6, z: -2.5 },
          { x: -5.6, z: -1.85 },
          { x: -4.75, z: -2.9 },
        ],
    side,
  })),
  {
    id: 'easy-chair',
    place: 'flat',
    group: 'easy-chair',
    pose: 'sit',
    x: 3.9,
    z: 3.55,
    turn: Math.PI + 0.45,
    y: 0.13,
    leave: [{ x: 3.6, z: 2.75 }],
  },
  {
    id: 'bunk-0',
    place: 'jail',
    group: 'bunk-0',
    pose: 'lie',
    x: 1.42,
    z: -1.45,
    turn: -Math.PI / 2,
    y: 0.5,
    leave: [{ x: 1.2, z: -0.7 }],
  },
  {
    id: 'bunk-1',
    place: 'jail',
    group: 'bunk-1',
    pose: 'lie',
    x: -1.95,
    z: -0.92,
    turn: 0,
    y: 0.5,
    leave: [{ x: -1.2, z: -0.6 }],
  },
]

const ON_SEAT_WITHIN_M = 0.3

export const seatAt = (
  seats: ReadonlyArray<Seat>,
  place: Place,
  { x, z }: { x: number; z: number },
) =>
  seats.find(
    (seat) =>
      seat.place === place &&
      Math.hypot(seat.x - x, seat.z - z) < ON_SEAT_WITHIN_M,
  ) ?? null

export function freeSeat(
  seats: ReadonlyArray<Seat>,
  {
    group,
    place,
    outfit,
    at,
    taken,
  }: {
    group: string
    place: Place
    outfit: 0 | 1
    at: { x: number; z: number }
    taken: ReadonlyArray<string>
  },
): Seat | null {
  const away = (seat: Seat) => Math.hypot(seat.x - at.x, seat.z - at.z)
  const free = seats.filter(
    (seat) =>
      seat.group === group &&
      seat.place === place &&
      !taken.includes(seat.id) &&
      (seat.side ?? outfit) === outfit,
  )
  return free.sort((one, other) => away(one) - away(other))[0] ?? null
}
