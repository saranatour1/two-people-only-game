type Point = { x: number; z: number }
type Spot = Point & { turn: number }
export type Chair = Spot & { leave: ReadonlyArray<Point> }

const SEAT_TO_STAND_M = { front: 0.6, side: 0.5 }
const WAY_OUT_IS_BESIDE_BELOW = 0.5
export const SIT_DOWN_S = 0.95
export const STANDS = 0.5
const PACE = { walks: 1.7, turns: 6.5 }
const LONGEST_WALK = 0.9
const SHUFFLE_SPEED = 0.8

const { PI, cos, exp, hypot, max, min, sin } = Math
export function ease(value: number, from: number, to: number) {
  const share = min(1, max(0, (value - from) / (to - from)))
  return share * share * (3 - 2 * share)
}
export const gapOf = (from: number, to: number) =>
  Math.atan2(sin(to - from), cos(to - from))

export function edgeOf({ x, z, turn, leave }: Chair, from: Point): Point {
  const way = [...leave].sort(
    (one, other) =>
      hypot(one.x - from.x, one.z - from.z) -
      hypot(other.x - from.x, other.z - from.z),
  )[0]
  const ahead = { x: sin(turn), z: cos(turn) }
  if (!way)
    return {
      x: x + ahead.x * SEAT_TO_STAND_M.front,
      z: z + ahead.z * SEAT_TO_STAND_M.front,
    }
  const [dx, dz] = [way.x - x, way.z - z]
  const far = hypot(dx, dz) || 1
  if ((dx * ahead.x + dz * ahead.z) / far > WAY_OUT_IS_BESIDE_BELOW)
    return {
      x: x + ahead.x * SEAT_TO_STAND_M.front,
      z: z + ahead.z * SEAT_TO_STAND_M.front,
    }
  return {
    x: x + (dx / far) * SEAT_TO_STAND_M.side,
    z: z + (dz / far) * SEAT_TO_STAND_M.side,
  }
}

export function walkFor(from: Spot, edge: Point, turn: number) {
  const walks = hypot(edge.x - from.x, edge.z - from.z) / PACE.walks
  const turns = Math.abs(gapOf(from.turn, turn)) / PACE.turns
  return min(LONGEST_WALK, max(walks, turns))
}

export type Bearing = {
  up: number
  lean: number
  crouch: number
  hop: number
  lift: number
  squash: number
  kick: number
}
export const STANDING: Bearing = {
  up: 0,
  lean: 0,
  crouch: 0,
  hop: 0,
  lift: 0,
  squash: 0,
  kick: 0,
}
export const SEATED: Bearing = { ...STANDING, up: 1, lift: 1 }

const SLIDE_FORWARD_S = 0.14
const [OFF, ON] = [0.24, 0.5]

export function sitting(at: number): Bearing & { gone: number } {
  if (at >= SIT_DOWN_S) return { ...SEATED, gone: 1 }
  const flies = min(1, max(0, (at - OFF) / (ON - OFF)))
  const landed = max(0, at - ON)
  const rest = landed ? 1 - ease(at, SIT_DOWN_S - 0.2, SIT_DOWN_S) : 0
  return {
    gone: ease(at, OFF - 0.08, ON),
    up: ease(at, OFF - 0.02, ON),
    lean: 0.34 * (ease(at, 0, OFF) - ease(at, OFF + 0.04, ON + 0.14)),
    crouch:
      0.1 * (ease(at, 0.02, OFF - 0.02) - ease(at, OFF - 0.02, OFF + 0.12)),
    hop: 0.09 * sin(flies * PI),
    lift: ease(at, OFF, ON + 0.06),
    squash: 0.12 * exp(-9 * landed) * sin(min(PI * 3, landed * 17)) * rest,
    kick: 0.6 * exp(-6 * landed) * sin(min(PI * 4, landed * 13)) * rest,
  }
}

export function standing(at: number): Bearing & { gone: number } {
  if (at >= STANDS) return { ...STANDING, gone: 1 }
  return {
    gone: ease(at, 0.08, 0.36),
    up: 1 - ease(at, 0.1, 0.34),
    lean: 0.3 * (ease(at, 0, 0.16) - ease(at, 0.2, STANDS)),
    crouch: 0.09 * (ease(at, 0.24, 0.36) - ease(at, 0.36, STANDS)),
    hop: 0.05 * sin(PI * min(1, max(0, (at - 0.08) / 0.26))),
    lift: 1 - ease(at, 0.06, 0.3),
    squash: 0,
    kick: 0,
  }
}

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share
const between = (from: Point, to: Point, share: number): Point => ({
  x: mix(from.x, to.x, share),
  z: mix(from.z, to.z, share),
})

export function sitter() {
  let chair: Chair | null = null
  let clock = Infinity
  let walks = 0
  let edge: Point = { x: 0, z: 0 }
  let from: Spot | null = null
  const shown: Bearing = { ...STANDING }

  return {
    shown,
    edge: () => edge,
    go(
      next: Chair | null,
      now: Spot & { speed: number },
      last: Spot | null,
      seconds: number,
      still = false,
    ): (Spot & { speed: number; seated: boolean }) | null {
      const isNew = next?.x !== chair?.x || next?.z !== chair?.z
      if (isNew) {
        chair = next
        from = last && { x: last.x, z: last.z, turn: last.turn }
        const to = next ?? now
        const far = from ? hypot(from.x - to.x, from.z - to.z) : Infinity
        clock = still || far > WALKS_TO_SEAT_WITHIN_M ? Infinity : 0
        walks = 0
        if (next) {
          edge = edgeOf(next, from ?? next)
          if (from) walks = walkFor(from, edge, next.turn)
        }
      } else clock += seconds
      if (!chair) edge = now

      if (!chair && clock >= STANDS) {
        Object.assign(shown, STANDING)
        return null
      }
      const at = clock - (chair ? walks : 0)
      const { gone, ...goal } = !chair
        ? standing(clock)
        : at < 0
          ? { ...STANDING, gone: 0 }
          : sitting(at)
      if (!chair) goal.crouch *= 1 - min(1, now.speed)
      const share = clock === Infinity ? 1 : 1 - exp(-32 * seconds)
      for (const key of Object.keys(goal) as Array<keyof Bearing>)
        shown[key] = mix(shown[key], goal[key], share)
      if (!chair)
        return {
          ...between(from ?? now, now, gone),
          turn: (from ?? now).turn + gapOf((from ?? now).turn, now.turn) * gone,
          speed: now.speed,
          seated: clock < SLIDE_FORWARD_S,
        }
      if (at < 0 && from) {
        const way = clock / walks
        const round = gapOf(from.turn, chair.turn) * ease(way, 0, 1)
        return {
          ...between(from, edge, way),
          turn: from.turn + round,
          speed: max(
            SHUFFLE_SPEED,
            hypot(edge.x - from.x, edge.z - from.z) / walks,
          ),
          seated: false,
        }
      }
      return {
        ...between(edge, chair, gone),
        turn: chair.turn,
        speed: 0,
        seated: at > OFF - 0.05,
      }
    },
  }
}
const WALKS_TO_SEAT_WITHIN_M = 2.6
