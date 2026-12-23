import type { Parking as Pose } from '../../../../convex/lib/driving'

/** Neighbours hear where a car is about this often, in milliseconds. */
const EVERY = 320
/** How far behind it is shown, so that there is always somewhere to go next. */
const BEHIND = 620
/** Further than it drives in a moment: it was somewhere else all along. */
const JUMP = 12
const KEPT = 8
/** After a silence it hurries, but hardly more than a car can. Metres a second. */
const CATCHES_UP = 17

type Mark = Pose & { at: number }

/**
 * Where a car is that somebody else drives. News of it comes a few times a
 * second and never quite in time, and in between it has to roll on smoothly.
 * Only depends on the time, so everything on board sees it in the same place.
 */
export function newTrail(start: Pose) {
  let marks: Array<Mark> = [{ ...start, at: -Infinity }]

  /** Puts it down somewhere, without driving there. */
  function put({ x, z, turn }: Pose) {
    marks = [{ x, z, turn, at: -Infinity }]
  }

  function push({ x, z, turn }: Pose, now: number) {
    const last = marks[marks.length - 1]
    if (x === last.x && z === last.z && turn === last.turn) return
    const metres = Math.hypot(x - last.x, z - last.z)
    if (metres > JUMP) return put({ x, z, turn })
    const due = last.at + EVERY
    const takes = (metres / CATCHES_UP) * 1000
    if (now - last.at > EVERY * 3) {
      // It stood still until just now.
      const from = now - EVERY
      const at = Math.max(now, from + takes)
      marks.push({ ...last, at: from }, { x, z, turn, at })
    } else {
      // It has already come to the end, and goes on from there without a jump.
      last.at = Math.max(last.at, now - BEHIND)
      // Late or early is mostly the network, and not the car.
      const at = Math.max(last.at + takes, due + (now - due) * 0.25)
      marks.push({ x, z, turn, at })
    }
    marks = marks.slice(-KEPT)
  }

  /** Where it is, and how fast it goes, in metres a second. */
  function at(now: number): Pose & { speed: number } {
    const shown = now - BEHIND
    const next = marks.findIndex((mark) => mark.at > shown)
    if (next <= 0) {
      const { x, z, turn } = marks[next < 0 ? marks.length - 1 : 0]
      return { x, z, turn, speed: 0 }
    }
    const [from, to] = [marks[next - 1], marks[next]]
    const share =
      from.at === -Infinity ? 1 : (shown - from.at) / (to.at - from.at)
    const gap = Math.atan2(
      Math.sin(to.turn - from.turn),
      Math.cos(to.turn - from.turn),
    )
    const [dx, dz] = [to.x - from.x, to.z - from.z]
    const metres = dx * Math.sin(from.turn) + dz * Math.cos(from.turn)
    return {
      x: from.x + dx * share,
      z: from.z + dz * share,
      turn: from.turn + gap * share,
      speed: (metres / (to.at - from.at)) * 1000,
    }
  }

  return { put, push, at }
}
