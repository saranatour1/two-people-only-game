import { Euler, Quaternion, Vector3 } from 'three'
import {
  DOTS_EVERY_M,
  GRAVITY,
  UPWARD,
  facing,
  frameOn,
  run,
  trainOn,
} from './course.ts'
import type { Course, Frame, Pace } from './course.ts'
import { COASTER } from './layout.ts'

export type { Frame }

const START = { x: 0, z: 30 }
const NORTH = Math.PI
type Piece = { long: number } | { r: number; side: 'left' | 'right' }
const PIECES: ReadonlyArray<Piece> = [
  { long: 180 },
  { r: 15, side: 'right' },
  { long: 230 },
  { r: 20, side: 'left' },
  { long: 200 },
  { r: 20, side: 'right' },
  { long: 182 },
  { r: 55, side: 'right' },
  { long: 32 },
]
const STATION_TRACK_HEIGHT_M = 0.42
const HEIGHTS: ReadonlyArray<readonly [at: number, high: number]> = [
  [0, STATION_TRACK_HEIGHT_M],
  [40, STATION_TRACK_HEIGHT_M],
  [174, 50],
  [215, 49],
  [281, 3.4],
  [333, 32],
  [385, 4],
  [488, 28],
  [545, 4],
  [592, 23],
  [639, 4],
  [751, 21],
  [800, 4],
  [840, 15],
  [880, 4],
  [912, 10],
  [944, 4],
  [1010, 7],
  [1075, 3.4],
  [1132, STATION_TRACK_HEIGHT_M],
  [1169.7, STATION_TRACK_HEIGHT_M],
]
const LIFT = { from: 40, to: 174, bend: 0.12 }

function heightAt(s: number) {
  const next = Math.max(
    1,
    HEIGHTS.findIndex(([at]) => at >= s),
  )
  const [[from, low], [to, high]] = [HEIGHTS[next - 1], HEIGHTS[next]]
  const t = (s - from) / (to - from)
  if (from !== LIFT.from)
    return low + (high - low) * (0.5 - Math.cos(t * Math.PI) / 2)
  const { bend } = LIFT
  const steep = 1 / (1 - bend)
  const share =
    t < bend
      ? (steep * t * t) / (2 * bend)
      : t > 1 - bend
        ? 1 - (steep * (1 - t) ** 2) / (2 * bend)
        : steep * (t - bend / 2)
  return low + (high - low) * share
}

type Dot = { at: Vector3; turn: number; bend: number }

function lay() {
  const dots: Array<Dot> = []
  let { x, z } = START
  let turn = NORTH
  let gone = 0
  let left = 0
  for (const piece of PIECES) {
    const long = 'r' in piece ? Math.PI * piece.r : piece.long
    const bend = 'r' in piece ? (piece.side === 'left' ? 1 : -1) / piece.r : 0
    let s = left
    for (; s < long; s += DOTS_EVERY_M) {
      const angle = turn + bend * s
      const [px, pz] = bend
        ? [
            x + (Math.cos(turn) - Math.cos(angle)) / bend,
            z + (Math.sin(angle) - Math.sin(turn)) / bend,
          ]
        : [x + Math.sin(turn) * s, z + Math.cos(turn) * s]
      dots.push({
        at: new Vector3(
          COASTER.x + px,
          heightAt(Math.min(gone + s, HEIGHTS.at(-1)![0])),
          COASTER.z + pz,
        ),
        turn: angle,
        bend,
      })
    }
    left = s - long
    const angle = turn + bend * long
    if (bend) {
      x += (Math.cos(turn) - Math.cos(angle)) / bend
      z += (Math.sin(angle) - Math.sin(turn)) / bend
    } else {
      x += Math.sin(turn) * long
      z += Math.cos(turn) * long
    }
    turn = angle
    gone += long
  }
  return dots
}

export const TRAIN_STOPS_AT_M = 28
const PACE: Pace = {
  stopsAt: TRAIN_STOPS_AT_M,
  drives: [
    { from: 0, to: LIFT.from, speed: 4, pull: 2.4 },
    { from: LIFT.from, to: LIFT.to, speed: 8.5, pull: 2.4 },
  ],
  drag: { rolls: 0.012, wind: 0.00045 },
  slowest: 3,
  into: { slow: 0.6, station: 4, inside: 3, before: 9 },
}

const MAX_BANKING = 1.05
const BANKING_EASES_POINTS = 26

function make(): Course {
  const dots = lay()
  const spots = dots.map(({ at }) => at)
  const ran = run(spots, PACE)
  const count = dots.length
  const wanted = dots.map(({ bend }, i) =>
    Math.max(
      -MAX_BANKING,
      Math.min(MAX_BANKING, Math.atan((bend * ran.speeds[i] ** 2) / GRAVITY)),
    ),
  )
  const ahead = new Vector3()
  const turns = dots.map((_, i) => {
    let lean = 0
    let weight = 0
    for (let by = -BANKING_EASES_POINTS; by <= BANKING_EASES_POINTS; by++) {
      const share = 1 + Math.cos((by / BANKING_EASES_POINTS) * Math.PI)
      lean += wanted[(i + by + count) % count] * share
      weight += share
    }
    ahead
      .copy(dots[(i + 1) % count].at)
      .sub(dots[(i - 1 + count) % count].at)
      .normalize()
    return facing(ahead, UPWARD).multiply(
      new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -lean / weight),
    )
  })
  return { ...ran, spots, turns }
}
let made: Course | undefined
export const track = () => (made ??= make())

export const frameAt = (metres: number, into?: Frame) =>
  frameOn(track(), metres, into)

const TRAINS = [0, 1] as const
export type TrainId = (typeof TRAINS)[number]
export const ROUND_MS = 104_000

const ridesMs = () => track().takes * 1000
export const waitsMs = () => ROUND_MS - ridesMs()

export function trainAt(train: TrainId, now: number) {
  const { flat, ...is } = trainOn(
    track(),
    {
      stopsAt: TRAIN_STOPS_AT_M,
      round: ROUND_MS,
      shift: (train * ROUND_MS) / 2,
    },
    now,
  )
  return { ...is, isLifted: !is.isIn && flat > LIFT.from && flat < LIFT.to }
}

export const waitingTrain = (now: number) =>
  TRAINS.find((train) => trainAt(train, now).isIn) ?? null
export const nextIn = (now: number) =>
  Math.min(...TRAINS.map((train) => trainAt(train, now).back))

export const CARS_PER_TRAIN = 5
export const ROW = 1.45
export const CAR = ROW * 2
export const ROWS = CARS_PER_TRAIN * 2
export const NOSE_TO_FIRST_ROW = 1.15
export const ASIDE = 0.36
export const CAR_FLOOR_HEIGHT_M = 0.3

const SECOND_TRAIN_OFFSET_M = 0.4
export type SeatIn = { train: TrainId; row: number; side: 0 | 1 }
export const spotOf = ({ train, row, side }: SeatIn) => ({
  x: COASTER.x + (side ? ASIDE : -ASIDE),
  z:
    COASTER.z +
    START.z -
    TRAIN_STOPS_AT_M +
    NOSE_TO_FIRST_ROW +
    row * ROW +
    train * SECOND_TRAIN_OFFSET_M,
  turn: NORTH,
})
export function seatOf({ x, z }: { x: number; z: number }): SeatIn {
  const back = z - spotOf({ train: 0, row: 0, side: 0 }).z
  const row = Math.floor((back + 0.15) / ROW)
  return {
    train: back - row * ROW > SECOND_TRAIN_OFFSET_M / 2 ? 1 : 0,
    row: Math.max(0, Math.min(ROWS - 1, row)),
    side: x > COASTER.x ? 1 : 0,
  }
}

const frame: Frame = { at: new Vector3(), turn: new Quaternion() }
export const rowFrame = ({ train, row }: SeatIn, now: number, back = 0) =>
  frameAt(
    trainAt(train, now).metres - NOSE_TO_FIRST_ROW - row * ROW - back,
    frame,
  )

const out = new Vector3()
const lean = new Euler()
export function seatedAt(spot: { x: number; z: number }, now: number) {
  const seat = seatOf(spot)
  const { at, turn } = rowFrame(seat, now)
  out
    .set(seat.side ? -ASIDE : ASIDE, CAR_FLOOR_HEIGHT_M, 0)
    .applyQuaternion(turn)
    .add(at)
  lean.setFromQuaternion(turn, 'YXZ')
  return {
    x: out.x,
    z: out.z,
    floor: out.y,
    turn: lean.y,
    lean: { pitch: lean.x, roll: lean.z },
    speed: 0,
    seat: { y: 0, pose: 'sit' as const },
  }
}
