import { Matrix4, Quaternion, Vector3 } from 'three'

export type Frame = { at: Vector3; turn: Quaternion }
export type Course = {
  spots: ReadonlyArray<Vector3>
  turns: ReadonlyArray<Quaternion>
  along: ReadonlyArray<number>
  speeds: ReadonlyArray<number>
  times: ReadonlyArray<number>
  long: number
  takes: number
}

export const GRAVITY = 9.81
export const DOTS_EVERY_M = 0.5
export const FORWARD = new Vector3(0, 0, 1)
export const UPWARD = new Vector3(0, 1, 0)

export function indexIn(list: ReadonlyArray<number>, value: number) {
  let [low, high] = [1, list.length - 1]
  while (low < high) {
    const middle = (low + high) >> 1
    if (list[middle] < value) low = middle + 1
    else high = middle
  }
  return low
}

export function frameOn(
  { along, spots, turns, long }: Course,
  metres: number,
  into?: Frame,
): Frame {
  const s = ((metres % long) + long) % long
  const next = indexIn(along, s)
  const share = (s - along[next - 1]) / (along[next] - along[next - 1] || 1)
  const frame = into ?? { at: new Vector3(), turn: new Quaternion() }
  const to = next % spots.length
  frame.at.lerpVectors(spots[next - 1], spots[to], share)
  frame.turn.slerpQuaternions(turns[next - 1], turns[to], share)
  return frame
}

export type Drive = { from: number; to: number; speed: number; pull: number }
export type Pace = {
  stopsAt: number
  drives: ReadonlyArray<Drive>
  drag: { rolls: number; wind: number }
  slowest: number
  into: { slow: number; station: number; inside: number; before: number }
}

export function run(
  spots: ReadonlyArray<Vector3>,
  { stopsAt, drives, drag, slowest, into }: Pace,
) {
  const count = spots.length
  const along = [0]
  for (let i = 1; i <= count; i++)
    along.push(along[i - 1] + spots[i % count].distanceTo(spots[i - 1]))
  const long = along[count]
  const speeds: Array<number> = []
  let v = into.station
  for (let i = 0; i <= count; i++) {
    const flat = i * DOTS_EVERY_M
    const metres = i ? along[i] - along[i - 1] : 0
    const drive = drives.find(({ from, to }) => flat >= from && flat < to)
    if (flat <= stopsAt)
      v = Math.max(
        into.slow,
        Math.min(into.station, Math.sqrt(into.inside * (stopsAt - flat))),
      )
    else if (drive)
      v =
        v > drive.speed
          ? Math.max(drive.speed, Math.sqrt(Math.max(0, v * v - 16 * metres)))
          : Math.min(drive.speed, Math.sqrt(v * v + drive.pull * metres))
    else {
      const down = spots[i - 1].y - spots[i % count].y
      const lost = (drag.rolls * GRAVITY + drag.wind * v * v) * metres
      v = Math.sqrt(
        Math.max(slowest ** 2, v * v + 2 * GRAVITY * down - 2 * lost),
      )
      const rest = long - along[i]
      v = Math.min(v, Math.sqrt(into.station ** 2 + into.before * rest))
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

export function trainOn(
  course: Course,
  { stopsAt, round, shift }: { stopsAt: number; round: number; shift: number },
  now: number,
) {
  const { along, times, speeds, takes } = course
  const phase = (((now + shift) % round) + round) % round
  const waits = round - takes * 1000
  if (phase < waits)
    return {
      metres: stopsAt,
      speed: 0,
      flat: stopsAt,
      isIn: true,
      leaves: now + waits - phase,
      back: now + round - phase,
    }
  const begins = times[indexIn(along, stopsAt)]
  const time = ((phase - waits) / 1000 + begins) % takes
  const next = indexIn(times, time)
  const share = (time - times[next - 1]) / (times[next] - times[next - 1])
  return {
    metres: along[next - 1] + (along[next] - along[next - 1]) * share,
    speed: speeds[next - 1] + (speeds[next] - speeds[next - 1]) * share,
    flat: next * DOTS_EVERY_M,
    isIn: false,
    leaves: now + round - phase + waits,
    back: now + round - phase,
  }
}

const basis = new Matrix4()
const side = new Vector3()
const over = new Vector3()
export const facing = (
  ahead: Vector3,
  up: Vector3,
  into = new Quaternion(),
) => {
  side.crossVectors(up, ahead).normalize()
  over.crossVectors(ahead, side)
  return into.setFromRotationMatrix(basis.makeBasis(side, over, ahead))
}

export type Piece = {
  long: number
  climb?: number
  bend?: number
  roll?: number
  lean?: number
}

const EASES_SHARE = 0.28
const eased = (t: number) => {
  const share = Math.min(1, Math.min(t, 1 - t) / EASES_SHARE)
  return share * share * (3 - 2 * share)
}
const EASED_TOTAL = 1 - EASES_SHARE

export function lay(
  start: { at: Vector3; heading: number },
  pieces: ReadonlyArray<Piece>,
  home: { reach: readonly [out: number, back: number]; lean?: number },
) {
  const spots: Array<Vector3> = []
  const turns: Array<Quaternion> = []
  const at = start.at.clone()
  const turn = new Quaternion().setFromAxisAngle(UPWARD, start.heading)
  const first = { at: at.clone(), turn: turn.clone() }
  const by = new Quaternion()
  const way = new Vector3()
  const axis = new Vector3()
  const drop = (lean: number) => {
    spots.push(at.clone())
    turns.push(turn.clone().multiply(by.setFromAxisAngle(FORWARD, -lean)))
  }
  let left = 0
  const FINE = 5
  const step = DOTS_EVERY_M / FINE
  for (const { long, climb = 0, bend = 0, roll = 0, lean = 0 } of pieces) {
    const count = Math.round(long / step)
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const rate = eased(t) / EASED_TOTAL / count
      if (left-- <= 0) {
        drop(lean * eased(t))
        left = FINE - 1
      }
      turn.premultiply(by.setFromAxisAngle(UPWARD, bend * rate))
      turn.multiply(by.setFromAxisAngle(axis.set(1, 0, 0), -climb * rate))
      turn.multiply(by.setFromAxisAngle(FORWARD, roll * rate))
      turn.normalize()
      at.addScaledVector(way.copy(FORWARD).applyQuaternion(turn), step)
    }
  }
  const last = { at: at.clone(), turn: turn.clone() }
  const [out, back] = home.reach
  const from = new Vector3(0, 0, out).applyQuaternion(last.turn)
  const to = new Vector3(0, 0, back).applyQuaternion(first.turn)
  const point = (t: number, into: Vector3) => {
    const [t2, t3] = [t * t, t * t * t]
    return into
      .copy(last.at)
      .multiplyScalar(2 * t3 - 3 * t2 + 1)
      .addScaledVector(from, t3 - 2 * t2 + t)
      .addScaledVector(first.at, 3 * t2 - 2 * t3)
      .addScaledVector(to, t3 - t2)
  }
  const SAMPLES = 400
  const reached = [0]
  const [a, b] = [new Vector3(), new Vector3()]
  for (let i = 1; i <= SAMPLES; i++)
    reached.push(
      reached[i - 1] +
        point(i / SAMPLES, a).distanceTo(point((i - 1) / SAMPLES, b)),
    )
  const total = reached[SAMPLES]
  const count = Math.round(total / DOTS_EVERY_M)
  const up = new Vector3()
  const [up0, up1] = [last.turn, first.turn].map((one) =>
    UPWARD.clone().applyQuaternion(one),
  )
  for (let i = 0; i < count; i++) {
    const s = (i / count) * total
    const next = indexIn(reached, s)
    const t =
      (next -
        1 +
        (s - reached[next - 1]) / (reached[next] - reached[next - 1])) /
      SAMPLES
    point(t, a)
    point(Math.min(1, t + 0.004), b)
    way.subVectors(b, point(Math.max(0, t - 0.004), new Vector3())).normalize()
    const soft = t * t * (3 - 2 * t)
    up.copy(up0).lerp(up1, soft).normalize()
    spots.push(a.clone())
    turns.push(
      facing(way, up).multiply(
        by.setFromAxisAngle(FORWARD, -(home.lean ?? 0) * eased(t)),
      ),
    )
  }
  return { spots, turns, closing: last }
}
