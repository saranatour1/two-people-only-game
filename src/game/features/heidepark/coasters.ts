import { Vector3 } from 'three'
import { lay, run } from './course.ts'
import type { Course, Pace, Piece } from './course.ts'

const EAST = Math.PI / 2
const STATION_TRACK_HEIGHT_M = 0.42
const INTO: Pace['into'] = { slow: 0.6, station: 3.5, inside: 3, before: 11 }
const lengths = (pieces: ReadonlyArray<Piece>) =>
  pieces.reduce<Array<number>>(
    (all, { long }) => [...all, (all.at(-1) ?? 0) + long],
    [],
  )

type Plan = {
  start: { x: number; z: number; heading: number }
  pieces: ReadonlyArray<Piece>
  home: Parameters<typeof lay>[2]
  pace: (ends: ReadonlyArray<number>) => Omit<Pace, 'into'>
}

function made({ start, pieces, home, pace }: Plan) {
  let course: Course | undefined
  return () => {
    if (course) return course
    const { spots, turns } = lay(
      {
        at: new Vector3(start.x, STATION_TRACK_HEIGHT_M, start.z),
        heading: start.heading,
      },
      pieces,
      home,
    )
    const ran = run(spots, { ...pace(lengths(pieces)), into: INTO })
    return (course = { ...ran, spots, turns })
  }
}

const DRAG = { rolls: 0.006, wind: 0.0002 }

export const kalmarTrack = made({
  start: { x: 44, z: 4, heading: EAST },
  pieces: [
    { long: 26 },
    { long: 10, climb: 0.785 },
    { long: 42 },
    { long: 10, climb: -0.785 },
    { long: 38, bend: Math.PI, lean: 0.12 },
    { long: 5 },
    { long: 14, climb: -Math.PI / 2 },
    { long: 11 },
    { long: 27, climb: Math.PI / 2 },
    { long: 22 },
    { long: 42, climb: Math.PI },
    { long: 16, roll: Math.PI, bend: 0.36 },
    { long: 12, climb: -0.35 },
    { long: 40, bend: Math.PI - 0.36, lean: 1.05 },
    { long: 14, climb: 0.77 },
    { long: 22, climb: -0.78 },
    { long: 14, climb: 0.36 },
  ],
  home: { reach: [66, 50], lean: 0.75 },
  pace: (ends) => ({
    stopsAt: 17,
    drives: [
      { from: 17, to: ends[0], speed: 3.5, pull: 2 },
      { from: ends[0], to: ends[3], speed: 5, pull: 2 },
      { from: ends[3], to: ends[4] - 3, speed: 3.6, pull: 1 },
      { from: ends[4] - 3, to: ends[5] + 2, speed: 1.1, pull: 1 },
    ],
    drag: DRAG,
    slowest: 3,
  }),
})

export const nachtflugTrack = made({
  start: { x: 14, z: -124, heading: EAST },
  pieces: [
    { long: 26 },
    { long: 10, climb: 0.785 },
    { long: 38 },
    { long: 10, climb: -0.785 },
    { long: 42, bend: Math.PI, lean: 0.1 },
    { long: 4 },
    { long: 16, roll: Math.PI },
    { long: 48, climb: Math.PI, bend: 0.22 },
    { long: 14, climb: 0.5 },
    { long: 12, climb: -0.5 },
    { long: 26, roll: -Math.PI * 2 },
    { long: 12, climb: -0.5 },
    { long: 12, climb: 0.5 },
    { long: 42, climb: Math.PI },
    { long: 14, roll: Math.PI, bend: -0.24 },
    { long: 12, climb: -0.45 },
    { long: 28, bend: -0.05, lean: -0.1 },
    { long: 14, climb: 0.45 },
    { long: 16, climb: 0.5 },
    { long: 20, climb: -0.8 },
    { long: 16, climb: 0.3 },
  ],
  home: { reach: [74, 74], lean: 0.85 },
  pace: (ends) => ({
    stopsAt: 17,
    drives: [
      { from: 17, to: ends[0], speed: 3.5, pull: 2 },
      { from: ends[0], to: ends[3], speed: 5, pull: 2 },
      { from: ends[3], to: ends[4] + 6, speed: 4, pull: 1 },
    ],
    drag: DRAG,
    slowest: 4,
  }),
})
