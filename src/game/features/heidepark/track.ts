import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { COASTER } from './layout.ts'

/**
 * The track of the wooden roller coaster, and where its two trains are. All of
 * it follows from the server's clock, so both players sit in the same train
 * without a word being sent.
 */

/** The way it goes, seen from above. It starts in the station, heading north. */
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
/** How high it is there, in metres along the way as seen from above. */
const FLOOR = 0.42
const HEIGHTS: ReadonlyArray<readonly [at: number, high: number]> = [
  [0, FLOOR],
  [40, FLOOR],
  // The lift goes up here, see `heightAt`.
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
  [1132, FLOOR],
  [1169.7, FLOOR],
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
  // Straight up, with a bend at both ends.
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

/** Metres between two points that are worked out. */
const STEP = 0.5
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
    for (; s < long; s += STEP) {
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

const GRAVITY = 9.81
/** Speeds in metres a second: just before it stops, in the station, up the lift. */
const PACE = { slow: 0.6, station: 4, lift: 8.5 }
/** What rolling and the wind take away. */
const DRAG = { rolls: 0.012, wind: 0.00045 }
/** How hard the brakes are, before the station and in it. */
const BRAKES = { before: 9, inside: 3 }
/** The nose of a train in the station is this far along the track. */
export const STOP = 28
/** How long the track is, how fast it goes where, and when it gets there. */
function run(dots: ReadonlyArray<Dot>) {
  const count = dots.length
  const along = [0]
  for (let i = 1; i <= count; i++)
    along.push(along[i - 1] + dots[i % count].at.distanceTo(dots[i - 1].at))
  const long = along[count]
  const speeds: Array<number> = []
  let v = PACE.station
  for (let i = 0; i <= count; i++) {
    const flat = i * STEP
    const metres = i ? along[i] - along[i - 1] : 0
    if (flat <= STOP)
      v = Math.max(
        PACE.slow,
        Math.min(PACE.station, Math.sqrt(BRAKES.inside * (STOP - flat))),
      )
    else if (flat < LIFT.from)
      v = Math.min(PACE.station, Math.sqrt(v * v + 2.4 * metres))
    else if (flat < LIFT.to)
      v = Math.min(PACE.lift, Math.sqrt(v * v + 2.4 * metres))
    else {
      const down = dots[i - 1].at.y - dots[i % count].at.y
      const lost = (DRAG.rolls * GRAVITY + DRAG.wind * v * v) * metres
      v = Math.sqrt(Math.max(9, v * v + 2 * GRAVITY * down - 2 * lost))
      // Slow enough for the station, however fast it came.
      const rest = long - along[i]
      v = Math.min(v, Math.sqrt(PACE.station ** 2 + BRAKES.before * rest))
    }
    speeds.push(v)
  }
  const times = [0]
  for (let i = 1; i <= count; i++)
    times.push(
      times[i - 1] +
        (2 * (along[i] - along[i - 1])) / (speeds[i] + speeds[i - 1]),
    )
  return { along, speeds, times, long, takes: times[count] }
}

/** Steepest that the track leans into a bend. */
const LEANS = 1.05
/** How far before a bend the track begins to lean, in points. */
const EASES = 26

function make() {
  const dots = lay()
  const ran = run(dots)
  const count = dots.length
  const wanted = dots.map(({ bend }, i) =>
    Math.max(
      -LEANS,
      Math.min(LEANS, Math.atan((bend * ran.speeds[i] ** 2) / GRAVITY)),
    ),
  )
  const up = new Vector3(0, 1, 0)
  const ahead = new Vector3()
  const side = new Vector3()
  const over = new Vector3()
  const basis = new Matrix4()
  const turns = dots.map((_, i) => {
    let lean = 0
    let weight = 0
    for (let by = -EASES; by <= EASES; by++) {
      const share = 1 + Math.cos((by / EASES) * Math.PI)
      lean += wanted[(i + by + count) % count] * share
      weight += share
    }
    ahead
      .copy(dots[(i + 1) % count].at)
      .sub(dots[(i - 1 + count) % count].at)
      .normalize()
    side.crossVectors(up, ahead).normalize()
    over.crossVectors(ahead, side)
    return (
      new Quaternion()
        .setFromRotationMatrix(basis.makeBasis(side, over, ahead))
        // Left is +x here, so leaning to the left is a turn against the clock.
        .multiply(
          new Quaternion().setFromAxisAngle(
            new Vector3(0, 0, 1),
            -lean / weight,
          ),
        )
    )
  })
  return { ...ran, spots: dots.map(({ at }) => at), turns }
}
let made: ReturnType<typeof make> | undefined
/** Worked out the first time somebody asks. */
export const track = () => (made ??= make())

export type Frame = { at: Vector3; turn: Quaternion }

/** The first point of a rising list that is not below a value. */
function indexIn(list: ReadonlyArray<number>, value: number) {
  let [low, high] = [1, list.length - 1]
  while (low < high) {
    const middle = (low + high) >> 1
    if (list[middle] < value) low = middle + 1
    else high = middle
  }
  return low
}

/** Where the track is after so many metres, and which way it looks. */
export function frameAt(metres: number, into?: Frame): Frame {
  const { along, spots, turns, long } = track()
  const s = ((metres % long) + long) % long
  const next = indexIn(along, s)
  const share = (s - along[next - 1]) / (along[next] - along[next - 1])
  const frame = into ?? { at: new Vector3(), turn: new Quaternion() }
  const to = next % spots.length
  frame.at.lerpVectors(spots[next - 1], spots[to], share)
  frame.turn.slerpQuaternions(turns[next - 1], turns[to], share)
  return frame
}

const TRAINS = [0, 1] as const
export type TrainId = (typeof TRAINS)[number]
/** One train is out while the other one waits, for the same time each. */
export const ROUND_MS = 104_000

const ridesMs = () => track().takes * 1000
/** How long a train waits for people. */
export const waitsMs = () => ROUND_MS - ridesMs()

const phaseOf = (train: TrainId, now: number) =>
  (now + (train * ROUND_MS) / 2) % ROUND_MS

/** Where a train's nose is, how fast it goes, and when it leaves or is back. */
export function trainAt(train: TrainId, now: number) {
  const phase = phaseOf(train, now)
  const waits = waitsMs()
  if (phase < waits)
    return {
      metres: STOP,
      speed: 0,
      isIn: true,
      isLifted: false,
      leaves: now + waits - phase,
      back: now + ROUND_MS - phase,
    }
  const { along, times, speeds, takes } = track()
  // The first metres of the track are behind the nose when it leaves.
  const begins = times[indexIn(along, STOP)]
  const time = ((phase - waits) / 1000 + begins) % takes
  const next = indexIn(times, time)
  const share = (time - times[next - 1]) / (times[next] - times[next - 1])
  const metres = along[next - 1] + (along[next] - along[next - 1]) * share
  const flat = next * STEP
  return {
    metres,
    speed: speeds[next - 1] + (speeds[next] - speeds[next - 1]) * share,
    isIn: false,
    isLifted: flat > LIFT.from && flat < LIFT.to,
    leaves: now + ROUND_MS - phase + waits,
    back: now + ROUND_MS - phase,
  }
}

/** The train that stands in the station, if one does. */
export const waitingTrain = (now: number) =>
  TRAINS.find((train) => trainAt(train, now).isIn) ?? null
/** When people can get into a train again. */
export const nextIn = (now: number) =>
  Math.min(...TRAINS.map((train) => trainAt(train, now).back))

/** Five cars with two rows each, and one row for every flat of the building. */
export const CARS = 5
export const ROW = 1.45
export const CAR = ROW * 2
export const ROWS = CARS * 2
/** Metres from the nose to the first row, and from the middle to a seat. */
export const FIRST = 1.15
export const ASIDE = 0.36
/** The floor of a car, above the rails. */
export const DECK = 0.3

/**
 * Whoever rides stands still for the server, at their seat in the station. The
 * second train has its own places there, a hand's width beside the others, so
 * where somebody is says all of it: the train, the row and the side.
 */
const SECOND = 0.4
export type SeatIn = { train: TrainId; row: number; side: 0 | 1 }
export const spotOf = ({ train, row, side }: SeatIn) => ({
  x: COASTER.x + (side ? ASIDE : -ASIDE),
  z: COASTER.z + START.z - STOP + FIRST + row * ROW + train * SECOND,
  turn: NORTH,
})
export function seatOf({ x, z }: { x: number; z: number }): SeatIn {
  const back = z - spotOf({ train: 0, row: 0, side: 0 }).z
  const row = Math.floor((back + 0.15) / ROW)
  return {
    train: back - row * ROW > SECOND / 2 ? 1 : 0,
    row: Math.max(0, Math.min(ROWS - 1, row)),
    side: x > COASTER.x ? 1 : 0,
  }
}

const frame: Frame = { at: new Vector3(), turn: new Quaternion() }
/** The frame of the track under a row. Each call uses the same one again. */
export const rowFrame = ({ train, row }: SeatIn, now: number, back = 0) =>
  frameAt(trainAt(train, now).metres - FIRST - row * ROW - back, frame)

const out = new Vector3()
const lean = new Euler()
/** Where somebody in a seat is, for their body. */
export function seatedAt(spot: { x: number; z: number }, now: number) {
  const seat = seatOf(spot)
  const { at, turn } = rowFrame(seat, now)
  // West is on the left, for whoever looks north.
  out
    .set(seat.side ? -ASIDE : ASIDE, DECK, 0)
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
