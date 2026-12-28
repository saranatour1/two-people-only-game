import { Euler, Quaternion, Vector3 } from 'three'
import type { Whereabouts } from '../people/routes'
import { along, lengthOf } from '../people/routes.ts'
import { STAND_FLOOR_M } from '../../world/stand-size.ts'
import type { MoveId } from '../moves/moves'
import { FORWARD, UPWARD } from './course.ts'
import type { Frame } from './course'
import { CENTRES, MIDDLE, STALLS } from './layout.ts'
import {
  FREIFALL,
  WHEEL_SEAT_Y,
  chairAt,
  freifall,
  gondolaAt,
  gondolaSwing,
  horseAt,
  raftAt,
  rideOf,
  shipSeat,
} from './rides.ts'

type Point = readonly [x: number, z: number]
type At = { x: number; z: number }

const FULL = Math.PI * 2
const PACE = 1.15
const BOARDS_AFTER_S = 5
const by = new Quaternion()
const out = new Vector3()
const offset = (into: Frame, x: number, y: number, z: number) =>
  into.at.add(out.set(x, y, z).applyQuaternion(into.turn))

const SEAT: Record<string, (now: number, into: Frame) => void> = {
  riesenrad: (now, into) => {
    gondolaAt(2, now, into.at)
    into.turn
      .setFromAxisAngle(UPWARD, Math.PI)
      .premultiply(by.setFromAxisAngle(FORWARD, gondolaSwing(2, now)))
    offset(into, 0.44, WHEEL_SEAT_Y, -0.52)
  },
  kettenflieger: (now, into) => {
    chairAt(1, now, into)
    offset(into, 0.37, 0, 0)
  },
  karussell: (now, into) => void horseAt(1, true, now, into),
  freifall: (now, into) => {
    const { y, turned } = freifall(now)
    const angle = (1.23 / FREIFALL.pairs) * FULL + turned
    into.at.set(
      CENTRES.freifall.x + Math.sin(angle) * FREIFALL.r,
      y,
      CENTRES.freifall.z + Math.cos(angle) * FREIFALL.r,
    )
    into.turn.setFromAxisAngle(UPWARD, angle)
  },
  windjammer: (now, into) => void shipSeat(3, 0, now, into),
  wildwasser: (now, into) => {
    raftAt(0, now, into)
    into.turn.multiply(by.setFromAxisAngle(UPWARD, 2.9))
    offset(into, 0, 0.16, -0.92)
  },
}

type Visit =
  | { stall: number }
  | {
      ride: string
      rounds: number
      way: ReadonlyArray<Point>
      does?: MoveId
    }

export const VISITS: Record<string, Visit> = {
  baker: { stall: 0 },
  barista: { stall: 1 },
  pharmacist: { stall: 2 },
  gardener: { stall: 3 },
  caretaker: {
    ride: 'wildwasser',
    rounds: 3,
    way: [
      [-7, 107],
      [-6, 111],
      [30, 111.4],
      [48, 109.6],
    ],
    does: 'point',
  },
  founder: {
    ride: 'riesenrad',
    rounds: 3,
    way: [
      [43, 27.6],
      [42, 22.6],
      [18, 15],
      [2, 9.4],
      [-20, 1],
    ],
    does: 'text',
  },
  collector: {
    ride: 'karussell',
    rounds: 4,
    way: [
      [-179, 83],
      [-175, 78.6],
      [-176, 64],
      [-186, 61],
      [-193, 63.4],
    ],
  },
  tinkerer: {
    ride: 'windjammer',
    rounds: 4,
    way: [
      [-140, 54.4],
      [-139.5, 49.6],
      [-118, 41],
      [-106, 24],
    ],
    does: 'point',
  },
  cyclist: {
    ride: 'freifall',
    rounds: 5,
    way: [
      [-22, -78],
      [-24, -75.4],
      [-37, -72],
      [-32, -46],
      [-29, -18],
    ],
    does: 'stretch',
  },
  student: {
    ride: 'kettenflieger',
    rounds: 4,
    way: [
      [150, 39.6],
      [141, 36.4],
      [132, 31],
      [143, 18],
      [156, 14],
    ],
    does: 'text',
  },
}

const roundOf = (() => {
  const known = new Map<string, number>()
  return (id: string) => {
    const round = known.get(id)
    if (round) return round
    const { at } = rideOf(id)
    const first = at(0, 0).back
    const long = at(0, first + 1).back - first
    known.set(id, long)
    return long
  }
})()

const frame: Frame = { at: new Vector3(), turn: new Quaternion() }
const lean = new Euler()
function seated(ride: string, now: number, round: number): Whereabouts {
  SEAT[ride](now, frame)
  lean.setFromQuaternion(frame.turn, 'YXZ')
  return {
    x: frame.at.x,
    z: frame.at.z,
    turn: lean.y,
    speed: 0,
    does: 'coaster',
    round,
    isExpected: true,
    floor: frame.at.y,
    rides: { pitch: lean.x, roll: lean.z },
  }
}

const BEHIND_COUNTER_M = 0.85
const behindCounter = ({ x, z, turn }: At & { turn: number }): At => ({
  x: x - Math.sin(turn) * BEHIND_COUNTER_M,
  z: z - Math.cos(turn) * BEHIND_COUNTER_M,
})
export const staffOf = (stall: number) =>
  Object.keys(VISITS).find((id) => {
    const visit = VISITS[id]
    return 'stall' in visit && visit.stall === stall
  })

export function atPark(id: string, seconds: number): Whereabouts {
  const visit = VISITS[id]
  if ('stall' in visit) {
    const stall = STALLS[visit.stall]
    return {
      ...behindCounter(stall),
      turn: stall.turn,
      speed: 0,
      does: null,
      round: 0,
      floor: STAND_FLOOR_M,
    }
  }
  const { ride, rounds, way, does = null } = visit
  const now = seconds * 1000
  const long = roundOf(ride)
  const since = long - (rideOf(ride).at(0, now).back - now)
  const start = Math.round((now - since) / long)
  const into = ((((start % rounds) + rounds) % rounds) * long + since) / 1000
  const round = Math.floor(start / rounds)
  const path = way.map(([x, z]) => [x + MIDDLE.x, z + MIDDLE.z] as const)
  const back = long / 1000
  if (into >= BOARDS_AFTER_S && into < back) return seated(ride, now, round)
  const walk = lengthOf(path) / PACE
  const total = (rounds * long) / 1000 - back
  const passed = into < BOARDS_AFTER_S ? total : into - back
  const rest = (total - walk * 2) / 2
  const [leaves, turnsBack] = [rest * 0.3, rest * 1.3 + walk]
  const isBack = passed >= turnsBack
  const walked = Math.max(0, passed - (isBack ? turnsBack : leaves))
  const metres = Math.min(walk, walked) * PACE
  const isWalking = walked > 0 && walked < walk
  const at = along(path, isBack ? lengthOf(path) - metres : metres)
  const isAway = !isWalking && !isBack && walked > 0
  return {
    x: at.x,
    z: at.z,
    turn: at.turn + (isBack ? Math.PI : 0),
    speed: isWalking ? PACE : 0,
    does: isAway ? does : null,
    round,
  }
}
