import { Euler, Quaternion, Vector3 } from 'three'
import { FORWARD, UPWARD, facing, frameOn, indexIn, trainOn } from './course.ts'
import type { Course, Frame } from './course.ts'
import { kalmarTrack, nachtflugTrack } from './coasters.ts'
import {
  CENTRES,
  COASTER,
  MIDDLE,
  PLATFORMS,
  RAILWAY,
  RAPIDS,
  STATION,
  seededDice,
} from './layout.ts'
import type { Obstacle } from '../../outdoors/obstacles.ts'
import * as koloss from './track.ts'

type At = { x: number; z: number }
type Standing = At & { turn: number }
type Area = At & { w: number; d: number }
export type Seat = { group: number; row: number; side: 0 | 1 }
export type Moment = {
  isIn: boolean
  leaves: number
  back: number
  gone: number
  count: number
}

export type Attraction = {
  id: string
  name: string
  detail: string
  high: number
  middle: At
  platforms: ReadonlyArray<Area>
  groups: number
  rows: number
  at: (group: number, now: number) => Moment
  frame: (seat: Seat, now: number, into: Frame) => Frame
  speed: (group: number, now: number) => number
  spotOf: (seat: Seat) => Standing
  seatOf: (spot: At) => Seat | null
  exit: (seat: Seat) => Standing
  stepOff?: (seat: Seat) => Standing
  platformOf?: (group: number) => number
  goes?: (platform: number) => string
  look: {
    behind: number
    above: number
    down: number
    ahead?: number
    steady?: number
  }
  told: { alone: string; both: string }
}

const FULL = Math.PI * 2
const eased = (t: number) => {
  const share = Math.min(1, Math.max(0, t))
  return share * share * (3 - 2 * share)
}
const mix = (a: number, b: number, share: number) => a + (b - a) * share

export function glide(share: number, ramp = 0.18) {
  const t = Math.min(1, Math.max(0, share))
  const top = 1 / (1 - ramp)
  if (t < ramp) return (top * t * t) / (2 * ramp)
  if (t > 1 - ramp) return 1 - (top * (1 - t) ** 2) / (2 * ramp)
  return top * (t - ramp / 2)
}

const cycle =
  (waits: number, takes: number, shift = 0) =>
  (group: number, now: number): Moment => {
    const round = (waits + takes) * 1000
    const since = now + shift * 1000 + (group * round) / 2
    const count = Math.floor(since / round)
    const phase = since - count * round
    const isIn = phase < waits * 1000
    const gone = Math.max(0, phase - waits * 1000)
    return {
      isIn,
      leaves: now + waits * 1000 - phase + (isIn ? 0 : round),
      back: now + round - phase,
      gone: gone / 1000,
      count,
    }
  }

const SIDE_M = 0.6
const ROW_M = 0.5
const GROUP_M = 0.2
const TENTH = 10
const desk = (
  from: At,
  { rows, turn }: { rows: number; turn: number },
): Pick<Attraction, 'spotOf' | 'seatOf'> => ({
  spotOf: ({ group, row, side }) => ({
    x: from.x + side * SIDE_M,
    z: from.z + row * ROW_M + group * GROUP_M,
    turn,
  }),
  seatOf: ({ x, z }) => {
    const steps = Math.round((z - from.z) * TENTH)
    const row = Math.floor(steps / (ROW_M * TENTH))
    const aside = x - from.x
    if (row < 0 || row >= rows || aside < -0.1 || aside > SIDE_M + 0.1)
      return null
    return {
      group: steps % (ROW_M * TENTH) ? 1 : 0,
      row,
      side: aside > SIDE_M / 2 ? 1 : 0,
    }
  },
})
const beside = (at: Standing) => (seat: Seat) => ({
  ...at,
  x: at.x + (seat.side ? 0.4 : -0.4) * Math.cos(at.turn),
  z: at.z - (seat.side ? 0.4 : -0.4) * Math.sin(at.turn),
})

const by = new Quaternion()
const out = new Vector3()
const up = new Vector3()
const ACROSS = new Vector3(1, 0, 0)

type Coaster = {
  course: () => Course
  stopsAt: number
  round: number
  place: (seat: Seat) => { x: number; y: number; back: number }
}
export function coasterRide({ course, stopsAt, round, place }: Coaster) {
  const train = (group: number, now: number) =>
    trainOn(
      course(),
      { stopsAt, round: round * 1000, shift: group * round * 500 },
      now,
    )
  return {
    train,
    at: (group: number, now: number): Moment => {
      const { isIn, leaves, back } = train(group, now)
      const count = Math.floor((now + group * round * 500) / (round * 1000))
      return { isIn, leaves, back, gone: 0, count }
    },
    speed: (group: number, now: number) => train(group, now).speed,
    frame: (seat: Seat, now: number, into: Frame) => {
      const { x, y, back } = place(seat)
      frameOn(course(), train(seat.group, now).metres - back, into)
      into.at.add(out.set(x, y, 0).applyQuaternion(into.turn))
      into.at.x += MIDDLE.x
      into.at.z += MIDDLE.z
      return into
    },
  }
}

export const KALMAR = { stopsAt: 17, row: 1.7, rows: 3, nose: 0.9, seat: 0.76 }
export const kalmarRide = coasterRide({
  course: kalmarTrack,
  stopsAt: KALMAR.stopsAt,
  round: 74,
  place: ({ row, side }) => ({
    x: side ? -KALMAR.seat / 2 : KALMAR.seat / 2,
    y: 0.62,
    back: KALMAR.nose + row * KALMAR.row,
  }),
})
export const NACHTFLUG = {
  stopsAt: 17,
  row: 1.9,
  rows: 5,
  nose: 1.2,
  inner: 1.2,
  outer: 1.96,
}
export const nachtflugRide = coasterRide({
  course: nachtflugTrack,
  stopsAt: NACHTFLUG.stopsAt,
  round: 84,
  place: ({ row, side }) => ({
    x: -(side ? NACHTFLUG.inner : NACHTFLUG.outer),
    y: 0.06,
    back: NACHTFLUG.nose + row * NACHTFLUG.row,
  }),
})

export const FREIFALL = {
  high: 56,
  low: 1,
  pairs: 10,
  r: 2.55,
  climbs: 15,
  tower: 66,
}
const freifallAt = cycle(16, 31)
const BRAKES_AT_M = 21
const FALL_M = FREIFALL.high - BRAKES_AT_M
const FALL_S = Math.sqrt((2 * FALL_M) / 9.81)
const FALL_SPEED = 9.81 * FALL_S
const BRAKE_TO_M = 3
const BRAKE_S = (2 * (BRAKES_AT_M - BRAKE_TO_M)) / FALL_SPEED
export function freifall(now: number) {
  const { gone, count } = freifallAt(0, now)
  const { high, low, climbs } = FREIFALL
  const turned = eased(gone / climbs) * FULL
  if (gone <= climbs)
    return { y: mix(low, high, glide(gone / climbs)), turned, speed: 4 }
  const holds = 1.6 + seededDice(count, 7) * 3.4
  let t = gone - climbs - holds
  if (t < 0) return { y: high, turned, speed: 0 }
  if (t < FALL_S) return { y: high - 4.905 * t * t, turned, speed: 9.81 * t }
  t -= FALL_S
  if (t < BRAKE_S) {
    const speed = FALL_SPEED * (1 - t / BRAKE_S)
    return {
      y: BRAKES_AT_M - ((FALL_SPEED + speed) / 2) * t,
      turned,
      speed,
    }
  }
  t -= BRAKE_S
  return { y: mix(BRAKE_TO_M, low, eased(t / 2.5)), turned, speed: 0 }
}

const WHEEL_DECK_Z = CENTRES.riesenrad.z - 6.1
export const RIESENRAD = {
  r: 13.6,
  hub: 17.2,
  hangs: 3.1,
  size: 1.25,
  rims: 1.75,
  count: 12,
  turns: 2,
}
export const WHEEL_SEAT_Y = 0.32 * RIESENRAD.size - RIESENRAD.hangs
const riesenradAt = cycle(14, 52)
export const riesenradTurn = (now: number) =>
  glide(riesenradAt(0, now).gone / 52, 0.1) * FULL * RIESENRAD.turns
export function gondolaAt(index: number, now: number, into: Vector3) {
  const angle = riesenradTurn(now) + (index / RIESENRAD.count) * FULL
  return into.set(
    CENTRES.riesenrad.x + Math.sin(angle) * RIESENRAD.r,
    RIESENRAD.hub - Math.cos(angle) * RIESENRAD.r,
    CENTRES.riesenrad.z,
  )
}
export const gondolaSwing = (index: number, now: number) =>
  Math.sin(now / 900 + index * 1.7) *
  0.05 *
  Math.min(1, riesenradAt(0, now).gone / 6)

export const KETTENFLIEGER = {
  r: 4.9,
  hub: 6.4,
  rises: 2.6,
  chain: 4.9,
  pairs: 12,
  turns: 6,
  takes: 48,
}
const kettenfliegerAt = cycle(15, KETTENFLIEGER.takes)
export function kettenflieger(now: number) {
  const { gone } = kettenfliegerAt(0, now)
  const { takes, turns, rises } = KETTENFLIEGER
  const share = Math.min(eased(gone / 13), eased((takes - gone) / 13))
  const spin = glide(gone / takes, 0.3)
  const speed = (share * turns * FULL) / (takes * 0.7)
  return {
    turned: spin * turns * FULL,
    lift: rises * share,
    tilt: 0.13 * eased((share - 0.55) / 0.45),
    tiltWay: gone * 0.55,
    swings: Math.atan(speed ** 2 * 0.82),
    speed: speed * 8,
  }
}
export function chairAt(pair: number, now: number, into: Frame) {
  const { turned, lift, tilt, tiltWay, swings } = kettenflieger(now)
  const { r, hub, chain, pairs } = KETTENFLIEGER
  const angle = (pair / pairs) * FULL - turned
  const [s, c] = [Math.sin(angle), Math.cos(angle)]
  const far = r + Math.sin(swings) * chain
  into.at.set(s * far, -Math.cos(swings) * chain, c * far)
  up.set(-s * Math.sin(swings), Math.cos(swings), -c * Math.sin(swings))
  facing(out.set(-c, 0, s), up, into.turn)
  by.setFromAxisAngle(out.set(Math.sin(tiltWay), 0, Math.cos(tiltWay)), tilt)
  into.turn.premultiply(by)
  into.at.applyQuaternion(by)
  into.at.x += CENTRES.kettenflieger.x
  into.at.y += hub + lift
  into.at.z += CENTRES.kettenflieger.z
  return into
}

export const WINDJAMMER = { hub: 10.2, hangs: 8.3, rows: 8, takes: 46 }
const windjammerAt = cycle(15, WINDJAMMER.takes)
const SWING_S = 5.4
export function windjammer(now: number) {
  const { gone } = windjammerAt(0, now)
  const share = Math.min(
    eased(gone / 24),
    eased((WINDJAMMER.takes - gone) / 14),
  )
  return 1.12 * share * Math.sin((gone / SWING_S) * FULL)
}
const SHIP_ROWS = [1, 2, 5, 6] as const
const windjammerRow = (row: number) =>
  row < 4 ? -4 + row * 0.95 : 4 - (7 - row) * 0.95

export const KARUSSELL = {
  pairs: 10,
  inner: 3.1,
  outer: 4.35,
  takes: 46,
  turns: 5,
}
const karussellAt = cycle(15, KARUSSELL.takes)
export const karussellTurn = (now: number) =>
  glide(karussellAt(0, now).gone / KARUSSELL.takes, 0.25) *
  FULL *
  KARUSSELL.turns
export function horseAt(
  pair: number,
  isOuter: boolean,
  now: number,
  into: Frame,
) {
  const { gone } = karussellAt(0, now)
  const share = Math.min(1, gone / 6, (KARUSSELL.takes - gone) / 6)
  const angle = (pair / KARUSSELL.pairs) * FULL - karussellTurn(now)
  const [s, c] = [Math.sin(angle), Math.cos(angle)]
  const r = isOuter ? KARUSSELL.outer : KARUSSELL.inner
  const bob = Math.sin(gone * 2.1 + pair * 2.5 + (isOuter ? 0 : 1.6)) * 0.2
  into.at.set(
    CENTRES.karussell.x + s * r,
    1.12 + bob * share,
    CENTRES.karussell.z + c * r,
  )
  facing(out.set(-c, 0, s), UPWARD, into.turn)
  return into
}

type Loop = {
  along: ReadonlyArray<number>
  long: number
  line: ReadonlyArray<readonly [number, number]>
}
function loopOf(line: Loop['line']): Loop {
  const along = [0]
  line.forEach(([x, z], i) => {
    const [bx, bz] = line[(i + 1) % line.length]
    along.push(along[i] + Math.hypot(bx - x, bz - z))
  })
  return { along, long: along.at(-1)!, line }
}
function pointOn({ along, long, line }: Loop, metres: number, into: Vector3) {
  const s = ((metres % long) + long) % long
  const next = indexIn(along, s)
  const share = (s - along[next - 1]) / (along[next] - along[next - 1] || 1)
  const [ax, az] = line[next - 1]
  const [bx, bz] = line[next % line.length]
  return into.set(mix(ax, bx, share), 0, mix(az, bz, share))
}
const [before, after] = [new Vector3(), new Vector3()]
function wagonOn(loop: Loop, metres: number, half: number, into: Frame) {
  pointOn(loop, metres - half, before)
  pointOn(loop, metres + half, after)
  into.at.addVectors(before, after).multiplyScalar(0.5)
  facing(out.subVectors(after, before).normalize(), UPWARD, into.turn)
  return into
}
function metresNear(loop: Loop, { x, z }: At) {
  let best = { far: Infinity, metres: 0 }
  loop.line.forEach(([px, pz], i) => {
    const far = Math.hypot(px - x, pz - z)
    if (far < best.far) best = { far, metres: loop.along[i] }
  })
  for (let m = best.metres - 6; m < best.metres + 6; m += 0.25) {
    pointOn(loop, m, before)
    const far = Math.hypot(before.x - x, before.z - z)
    if (far < best.far) best = { far, metres: m }
  }
  return best.metres
}

const rails = loopOf(RAILWAY)
export const HEIDEBAHN = {
  wagon: 5.4,
  rows: 9,
  wagons: 3,
  loco: 4.6,
  takes: 92,
}
const STOPS = [
  metresNear(rails, {
    x: PLATFORMS.heidebahnWest.x,
    z: PLATFORMS.heidebahnWest.z - 8,
  }),
  metresNear(rails, {
    x: PLATFORMS.heidebahnEast.x,
    z: PLATFORMS.heidebahnEast.z + 9,
  }),
] as const
const HEIDEBAHN_ROWS = Math.ceil(HEIDEBAHN.rows / 2)
export const HEIDEBAHN_TRAINS = [0, 1, 2, 3] as const
const STATIONS = 2
const startOf = (train: number) => train % STATIONS
const heidebahnAt = cycle(18, HEIDEBAHN.takes)
const stopped = (train: number, now: number) =>
  heidebahnAt(Math.floor(train / STATIONS), now)
export function heidebahn(train: number, now: number) {
  const from = startOf(train)
  const starts = STOPS[from]
  const next = STOPS[1 - from] + (from ? rails.long : 0)
  return mix(
    starts,
    next,
    glide(stopped(train, now).gone / HEIDEBAHN.takes, 0.07),
  )
}
export const wagonAt = (metres: number, half: number, into: Frame) =>
  wagonOn(rails, metres, half, into)
export const heidebahnRow = (row: number) => {
  const wagon = Math.floor(row / 3)
  return {
    back: HEIDEBAHN.loco + 0.5 + wagon * HEIDEBAHN.wagon + HEIDEBAHN.wagon / 2,
    along: 1.45 - (row % 3) * 1.5,
  }
}

const BODY_ON_RAILS = { wide: 0.85, wagon: 2.5, loco: 2.1 }
let trains: { at: number; bodies: ReadonlyArray<Obstacle> } | undefined
const railFrame: Frame = { at: new Vector3(), turn: new Quaternion() }
export function heidebahnBodies(now: number) {
  if (trains?.at === now) return trains.bodies
  const bodyAt = (metres: number, long: number): Obstacle => {
    const { at, turn } = wagonAt(metres, 1.6, railFrame)
    return {
      x: at.x,
      z: at.z,
      turn: 2 * Math.atan2(turn.y, turn.w),
      wide: BODY_ON_RAILS.wide,
      long,
    }
  }
  const bodies = HEIDEBAHN_TRAINS.flatMap((train) => {
    const front = heidebahn(train, now)
    return [
      bodyAt(front - HEIDEBAHN.loco / 2, BODY_ON_RAILS.loco),
      ...Array.from({ length: HEIDEBAHN.wagons }, (_, wagon) =>
        bodyAt(front - heidebahnRow(wagon * 3).back, BODY_ON_RAILS.wagon),
      ),
    ]
  })
  trains = { at: now, bodies }
  return bodies
}

const channel = loopOf(RAPIDS.line)
export const WILDWASSER = { r: 0.92, rows: 3, takes: 78 }
const wildwasserAt = cycle(14, WILDWASSER.takes)
const RAFT_STARTS_AT = metresNear(channel, {
  x: PLATFORMS.wildwasser.x,
  z: PLATFORMS.wildwasser.z - 4,
})
export function raftAt(group: number, now: number, into: Frame) {
  const { gone } = wildwasserAt(group, now)
  const share = Math.min(1, gone / 5, (WILDWASSER.takes - gone) / 5)
  const metres =
    RAFT_STARTS_AT - glide(gone / WILDWASSER.takes, 0.08) * channel.long
  wagonOn(channel, metres, 1, into)
  into.at.y =
    0.02 + (Math.sin(gone * 2.3) + Math.sin(gone * 3.7)) * 0.07 * share
  into.turn.setFromAxisAngle(
    UPWARD,
    eased(gone / WILDWASSER.takes) * FULL * 4 +
      Math.sin(gone * 0.7) * 0.5 * share,
  )
  into.turn.premultiply(
    by.setFromAxisAngle(FORWARD, Math.sin(gone * 1.9) * 0.06 * share),
  )
  into.turn.premultiply(
    by.setFromAxisAngle(ACROSS, Math.sin(gone * 2.6 + 1) * 0.07 * share),
  )
  return into
}
const offset = (into: Frame, x: number, y: number, z: number) =>
  into.at.add(out.set(x, y, z).applyQuaternion(into.turn))

const NEAR = { behind: 3.1, above: 1.05, down: 0.2 }
const south = (area: Area, along = 0): Standing => ({
  x: area.x + along,
  z: area.z + 0.6,
  turn: 0,
})

const KOLOSS: Attraction = {
  id: 'koloss',
  name: 'Koloss',
  detail: 'Wooden roller coaster',
  high: 30,
  middle: { x: COASTER.x + 20, z: COASTER.z },
  platforms: [STATION],
  groups: 2,
  rows: koloss.ROWS,
  at: (group, now) => {
    const { isIn, leaves, back } = koloss.trainAt(group as koloss.TrainId, now)
    return { isIn, leaves, back, gone: 0, count: 0 }
  },
  speed: (group, now) => koloss.trainAt(group as koloss.TrainId, now).speed,
  frame: ({ group, row, side }, now, into) => {
    const train = group as koloss.TrainId
    const { metres } = koloss.trainAt(train, now)
    koloss.frameAt(metres - koloss.NOSE_TO_FIRST_ROW - row * koloss.ROW, into)
    offset(
      into,
      side ? -koloss.ASIDE : koloss.ASIDE,
      koloss.CAR_FLOOR_HEIGHT_M,
      0,
    )
    return into
  },
  spotOf: ({ group, row, side }) =>
    koloss.spotOf({ train: group as koloss.TrainId, row, side }),
  seatOf: (spot) => {
    if (
      Math.abs(spot.x - COASTER.x) > 0.6 ||
      Math.abs(spot.z - STATION.z) > STATION.d / 2 + 1
    )
      return null
    const { train, ...seat } = koloss.seatOf(spot)
    return { group: train, ...seat }
  },
  exit: ({ group, row, side }) => ({
    x: COASTER.x - 1.9 - (side ? 0 : 0.7),
    z: koloss.spotOf({ train: group as koloss.TrainId, row, side }).z,
    turn: -Math.PI / 2,
  }),
  look: NEAR,
  told: {
    alone: 'Your legs are a little soft.',
    both: 'You both held on. Nobody has to know about the screaming.',
  },
}

const still: Pick<Attraction, 'groups' | 'speed'> = {
  groups: 1,
  speed: () => 2,
}

export const RIDES: ReadonlyArray<Attraction> = [
  KOLOSS,
  {
    id: 'kalmar',
    name: 'Kalmar',
    detail: 'Dive coaster',
    high: 40,
    middle: { x: MIDDLE.x + 80, z: MIDDLE.z - 4 },
    platforms: [PLATFORMS.kalmar],
    groups: 2,
    rows: KALMAR.rows,
    at: kalmarRide.at,
    speed: kalmarRide.speed,
    frame: kalmarRide.frame,
    ...desk(
      { x: PLATFORMS.kalmar.x + 1, z: PLATFORMS.kalmar.z - 1.8 },
      { rows: KALMAR.rows, turn: Math.PI / 2 },
    ),
    exit: beside(south(PLATFORMS.kalmar, -4)),
    look: { behind: 3.2, above: 1.35, down: 0.16 },
    told: {
      alone: 'You looked straight down for much too long.',
      both: 'Straight down, side by side. Both of you are a bit wet.',
    },
  },
  {
    id: 'nachtflug',
    name: 'Nachtflug',
    detail: 'Wing coaster',
    high: 38,
    middle: { x: MIDDLE.x + 40, z: MIDDLE.z - 130 },
    platforms: [PLATFORMS.nachtflug],
    groups: 2,
    rows: NACHTFLUG.rows,
    at: nachtflugRide.at,
    speed: nachtflugRide.speed,
    frame: nachtflugRide.frame,
    ...desk(
      { x: PLATFORMS.nachtflug.x + 2, z: PLATFORMS.nachtflug.z - 2 },
      { rows: NACHTFLUG.rows, turn: Math.PI / 2 },
    ),
    exit: beside(south(PLATFORMS.nachtflug, -2)),
    look: { behind: 3.4, above: 1.2, down: 0.14 },
    told: {
      alone: 'Nothing above you and nothing below. Your shoes are still on.',
      both: 'You flew over the woods with nothing under your feet.',
    },
  },
  {
    id: 'freifall',
    name: 'Freifall',
    detail: 'Drop tower',
    high: 64,
    middle: CENTRES.freifall,
    platforms: [{ ...CENTRES.freifall, w: 12, d: 12 }],
    ...still,
    rows: FREIFALL.pairs / 2,
    at: freifallAt,
    speed: (_, now) => freifall(now).speed,
    frame: ({ row, side }, now, into) => {
      const { y, turned } = freifall(now)
      const angle =
        ((row * 2 + (side ? 0.23 : -0.23)) / FREIFALL.pairs) * FULL + turned
      into.at.set(
        CENTRES.freifall.x + Math.sin(angle) * FREIFALL.r,
        y,
        CENTRES.freifall.z + Math.cos(angle) * FREIFALL.r,
      )
      into.turn.setFromAxisAngle(UPWARD, angle)
      return into
    },
    ...desk(
      { x: CENTRES.freifall.x + 2.6, z: CENTRES.freifall.z - 1 },
      { rows: FREIFALL.pairs / 2, turn: 0 },
    ),
    exit: beside({
      x: CENTRES.freifall.x,
      z: CENTRES.freifall.z + 7.6,
      turn: 0,
    }),
    look: { behind: 0.75, above: 0.85, down: 0.34 },
    told: {
      alone: 'Your stomach is still somewhere up there.',
      both: 'You both saw the whole park, and then very quickly the ground.',
    },
  },
  {
    id: 'riesenrad',
    name: 'Riesenrad',
    detail: 'Ferris wheel',
    high: 33,
    middle: CENTRES.riesenrad,
    platforms: [{ ...CENTRES.riesenrad, z: WHEEL_DECK_Z, w: 10, d: 4.4 }],
    ...still,
    rows: 2,
    at: riesenradAt,
    frame: ({ row, side }, now, into) => {
      gondolaAt(0, now, into.at)
      by.setFromAxisAngle(FORWARD, gondolaSwing(0, now))
      into.turn.setFromAxisAngle(UPWARD, row ? 0 : Math.PI).premultiply(by)
      offset(into, side ? -0.44 : 0.44, WHEEL_SEAT_Y, -0.52)
      return into
    },
    ...desk(
      { x: CENTRES.riesenrad.x - 0.3, z: CENTRES.riesenrad.z - 2.6 },
      { rows: 2, turn: 0 },
    ),
    exit: beside({
      x: CENTRES.riesenrad.x,
      z: WHEEL_DECK_Z,
      turn: Math.PI,
    }),
    look: { behind: -2.4, above: 0.5, down: 0.04, ahead: 0.52 },
    told: {
      alone: 'You could see all the way to the gate from up there.',
      both: 'It stopped for a moment at the very top. Neither of you minded.',
    },
  },
  {
    id: 'kettenflieger',
    name: 'Kettenflieger',
    detail: 'Wave swinger',
    high: 14,
    middle: CENTRES.kettenflieger,
    platforms: [{ ...CENTRES.kettenflieger, w: 17, d: 17 }],
    ...still,
    speed: (_, now) => kettenflieger(now).speed,
    rows: KETTENFLIEGER.pairs / 2,
    at: kettenfliegerAt,
    frame: ({ row, side }, now, into) => {
      chairAt(row * 2, now, into)
      offset(into, side ? -0.37 : 0.37, 0, 0)
      return into
    },
    ...desk(
      { x: CENTRES.kettenflieger.x + 3.6, z: CENTRES.kettenflieger.z - 1.5 },
      { rows: KETTENFLIEGER.pairs / 2, turn: 0 },
    ),
    exit: beside({
      x: CENTRES.kettenflieger.x,
      z: CENTRES.kettenflieger.z - 10,
      turn: Math.PI,
    }),
    look: { behind: 3, above: 1, down: 0.16, steady: 0.62 },
    told: {
      alone: 'The park is still turning, very slowly.',
      both: 'You flew side by side, and nearly held hands.',
    },
  },
  {
    id: 'windjammer',
    name: 'Windjammer',
    detail: 'Swinging ship',
    high: 14,
    middle: CENTRES.windjammer,
    platforms: [
      { ...CENTRES.windjammer, z: CENTRES.windjammer.z - 1, w: 11, d: 15 },
    ],
    ...still,
    speed: (_, now) => 9 * Math.abs(windjammer(now)),
    rows: SHIP_ROWS.length,
    at: windjammerAt,
    frame: (seat, now, into) =>
      shipSeat(SHIP_ROWS[seat.row], seat.side, now, into),
    ...desk(
      { x: CENTRES.windjammer.x - 3.4, z: CENTRES.windjammer.z - 1 },
      { rows: SHIP_ROWS.length, turn: 0 },
    ),
    exit: beside({
      x: CENTRES.windjammer.x,
      z: CENTRES.windjammer.z - 9.8,
      turn: Math.PI,
    }),
    look: { behind: 1.9, above: 1.2, down: 0.24 },
    told: {
      alone: 'Dry land has never felt so good.',
      both: 'Two sailors, one ship, and a lot of shouting.',
    },
  },
  {
    id: 'karussell',
    name: 'Karussell',
    detail: 'Carousel',
    high: 10,
    middle: CENTRES.karussell,
    platforms: [{ ...CENTRES.karussell, w: 15, d: 15 }],
    ...still,
    rows: KARUSSELL.pairs / 2,
    at: karussellAt,
    frame: ({ row, side }, now, into) =>
      horseAt(row * 2, side === 1, now, into),
    ...desk(
      { x: CENTRES.karussell.x + 2.6, z: CENTRES.karussell.z - 1.2 },
      { rows: KARUSSELL.pairs / 2, turn: 0 },
    ),
    exit: beside({
      x: CENTRES.karussell.x + 9,
      z: CENTRES.karussell.z,
      turn: Math.PI / 2,
    }),
    look: { behind: 3, above: 0.9, down: 0.14 },
    told: {
      alone: 'Your horse did very well.',
      both: 'Your horses rode side by side and neither of them won.',
    },
  },
  {
    id: 'heidebahn',
    name: 'Heidebahn',
    detail: 'Train around the park',
    high: 6,
    middle: PLATFORMS.heidebahnWest,
    platforms: [PLATFORMS.heidebahnWest, PLATFORMS.heidebahnEast],
    groups: HEIDEBAHN_TRAINS.length,
    rows: HEIDEBAHN_ROWS,
    platformOf: startOf,
    at: stopped,
    speed: () => 4,
    frame: ({ group, row, side }, now, into) => {
      const { back, along } = heidebahnRow(row * 2)
      wagonAt(heidebahn(group, now) - back, 1.7, into)
      offset(into, side ? -0.36 : 0.36, 0.62, along)
      return into
    },
    spotOf: ({ group, row, side }) =>
      heidebahnDesk[startOf(group)].spotOf({
        group: Math.floor(group / STATIONS),
        row,
        side,
      }),
    seatOf: (spot) => {
      const start = heidebahnDesk.findIndex(({ seatOf }) => seatOf(spot))
      if (start < 0) return null
      const seat = heidebahnDesk[start].seatOf(spot)!
      return { ...seat, group: start + seat.group * STATIONS }
    },
    exit: ({ group, side }) => heidebahnStop(1 - startOf(group), side),
    stepOff: ({ group, side }) => heidebahnStop(startOf(group), side),
    goes: (platform) => (platform ? 'to the entrance' : 'to the big coasters'),
    look: { behind: 1.9, above: 0.62, down: 0.06 },
    told: {
      alone: 'All change, please. That was the slow way round.',
      both: 'You waved at everybody you passed. Most of them waved back.',
    },
  },
  {
    id: 'wildwasser',
    name: 'Wildwasser',
    detail: 'River rafts',
    high: 6,
    middle: { x: PLATFORMS.wildwasser.x, z: PLATFORMS.wildwasser.z - 4 },
    platforms: [PLATFORMS.wildwasser],
    groups: 2,
    rows: 1,
    at: wildwasserAt,
    speed: () => 4,
    frame: ({ group, side }, now, into) => {
      raftAt(group, now, into)
      into.turn.multiply(by.setFromAxisAngle(UPWARD, side ? 0.45 : -0.45))
      offset(into, 0, 0.16, -WILDWASSER.r)
      return into
    },
    ...desk(
      { x: PLATFORMS.wildwasser.x, z: PLATFORMS.wildwasser.z - 1.6 },
      { rows: 1, turn: Math.PI },
    ),
    exit: beside({
      x: PLATFORMS.wildwasser.x + 3,
      z: PLATFORMS.wildwasser.z + 0.4,
      turn: 0,
    }),
    look: { behind: 2.7, above: 1.2, down: 0.24 },
    told: {
      alone: 'Dry shoes were a nice idea.',
      both: 'One of you got much wetter, and it was not an accident.',
    },
  },
]
function heidebahnStop(group: number, side: number): Standing {
  const { x, z } = [PLATFORMS.heidebahnWest, PLATFORMS.heidebahnEast][group]
  return { x: x + (side ? 0.6 : -0.2), z: z - 1, turn: Math.PI / 2 }
}
const heidebahnDesk = [PLATFORMS.heidebahnWest, PLATFORMS.heidebahnEast].map(
  (area) =>
    desk({ x: area.x - 0.4, z: area.z + 1 }, { rows: HEIDEBAHN_ROWS, turn: 0 }),
)

export function shipSeat(row: number, side: 0 | 1, now: number, into: Frame) {
  const angle = windjammer(now)
  const along = windjammerRow(row)
  by.setFromAxisAngle(ACROSS, angle)
  into.at
    .set(
      (side ? -0.37 : 0.37) * (along < 0 ? 1 : -1),
      -WINDJAMMER.hangs + along ** 2 * 0.055,
      along,
    )
    .applyQuaternion(by)
  into.at.x += CENTRES.windjammer.x
  into.at.y += WINDJAMMER.hub
  into.at.z += CENTRES.windjammer.z
  into.turn.setFromAxisAngle(UPWARD, along < 0 ? 0 : Math.PI).premultiply(by)
  return into
}

export const rideOf = (id: string) => RIDES.find((ride) => ride.id === id)!

export function seatedOn(spot: At) {
  for (const ride of RIDES) {
    const seat = ride.seatOf(spot)
    if (seat) return { ride, seat }
  }
  return null
}

const seatFrame: Frame = { at: new Vector3(), turn: new Quaternion() }
const lean = new Euler()
export function seatedAt(spot: At, now: number) {
  const found = seatedOn(spot)
  if (!found) return null
  const { at, turn } = found.ride.frame(found.seat, now, seatFrame)
  lean.setFromQuaternion(turn, 'YXZ')
  return {
    x: at.x,
    z: at.z,
    floor: at.y,
    turn: lean.y,
    lean: { pitch: lean.x, roll: lean.z },
    speed: 0,
    seat: { y: 0, pose: 'sit' as const },
  }
}

const viewFrame: Frame = { at: new Vector3(), turn: new Quaternion() }
const aim = new Quaternion()
const level = new Quaternion()
const HEAD_HEIGHT_M = 0.72
const LOOKS_AHEAD_M = 8
export function viewOf(
  { ride, seat }: { ride: Attraction; seat: Seat },
  now: number,
  aside: number,
  down: number,
) {
  const { at, turn } = ride.frame(seat, now, viewFrame)
  const { look } = ride
  if (look.steady)
    turn.slerp(
      level.setFromAxisAngle(UPWARD, lean.setFromQuaternion(turn, 'YXZ').y),
      look.steady,
    )
  aim
    .copy(turn)
    .multiply(by.setFromAxisAngle(UPWARD, aside))
    .multiply(by.setFromAxisAngle(ACROSS, down + look.down))
  const top = new Vector3(0, 1, 0).applyQuaternion(turn)
  const middle = seat.side ? 0.36 : -0.36
  const head = new Vector3(middle, HEAD_HEIGHT_M + look.above, look.ahead ?? 0)
    .applyQuaternion(turn)
    .add(at)
  return {
    eye: new Vector3(0, 0, -look.behind).applyQuaternion(aim).add(head),
    look: new Vector3(0, 0, LOOKS_AHEAD_M).applyQuaternion(aim).add(head),
    up: top,
    at: { x: at.x, z: at.z },
    speed: ride.speed(seat.group, now),
  }
}

export const waitingGroup = (ride: Attraction, now: number, here?: At) => {
  const groups = Array.from({ length: ride.groups }, (_, group) => group)
  const stops = here && ride.platformOf ? platformNear(ride, here) : null
  return (
    groups.find(
      (group) =>
        (stops === null || ride.platformOf!(group) === stops) &&
        ride.at(group, now).isIn,
    ) ?? null
  )
}
const GATES_CLOSE_BEFORE_MS = 1_500
export const openGroup = (ride: Attraction, now: number, here: At) => {
  const group = waitingGroup(ride, now, here)
  if (group === null) return null
  return ride.at(group, now).leaves - now < GATES_CLOSE_BEFORE_MS ? null : group
}
export const nextIn = (ride: Attraction, now: number) =>
  Math.min(
    ...Array.from(
      { length: ride.groups },
      (_, group) => ride.at(group, now).back,
    ),
  )
const outside = ({ x, z, w, d }: Area, at: At) =>
  Math.hypot(
    Math.max(0, Math.abs(at.x - x) - w / 2),
    Math.max(0, Math.abs(at.z - z) - d / 2),
  )
export const platformNear = ({ platforms }: Attraction, at: At) =>
  platforms.reduce(
    (best, area, index) =>
      outside(area, at) < outside(platforms[best], at) ? index : best,
    0,
  )
export const awayFrom = ({ platforms }: Attraction, at: At) =>
  Math.min(...platforms.map((area) => outside(area, at)))
