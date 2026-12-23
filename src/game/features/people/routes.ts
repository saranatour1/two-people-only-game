import type { MoveId } from '../moves/moves'
import { herDay } from './grandma.ts'

type Point = readonly [x: number, z: number]
type Route = {
  /** They walk along these and back again, all of it on open ground. */
  path: ReadonlyArray<Point>
  /** Seconds they stay at either end. */
  rest: number
  /** What they do there. */
  does?: MoveId
  /** What they turn to meanwhile. Without it they look where they were going. */
  faces?: Point
  /** Metres a second. */
  pace?: number
}

/** The pumpkin in EGG_SPOTS. */
const GERLINDE = [-43.6, 74.4] as const

/** What the townspeople do all day. Grandma has a day of her own in grandma.ts. */
export const ROUTES: Record<string, Route> = {
  baker: {
    path: [
      [3, 45.8],
      [13, 45.8],
    ],
    rest: 26,
  },
  caretaker: {
    path: [
      [25.4, 64],
      [25.8, 72],
    ],
    rest: 30,
    does: 'point',
  },
  barista: {
    path: [
      [-41.6, 51.4],
      [-41.7, 57.6],
    ],
    rest: 18,
  },
  founder: {
    path: [
      [-46.2, 57.2],
      [-46.3, 49.4],
    ],
    rest: 40,
    does: 'text',
  },
  dogwalker: {
    path: [
      [20.2, 84],
      // Between the plants and the hole in the street.
      [18.3, 48],
      [16.6, 46.4],
      [-34, 44.4],
    ],
    rest: 12,
    pace: 1.1,
  },
  pharmacist: {
    path: [
      [34, 43.4],
      [40.4, 42.6],
    ],
    rest: 34,
  },
  gardener: {
    path: [
      // On both sides of her. Whoever visits her comes from the front.
      [-44.5, 74.4],
      [-46, 70],
      [-41, 73],
      [-42.7, 74.4],
    ],
    rest: 28,
    does: 'tend',
    faces: GERLINDE,
  },
  collector: {
    path: [
      [-110, -174],
      [-106.5, -171],
    ],
    rest: 36,
  },
  tinkerer: {
    path: [
      [-598, 250.5],
      [-590, 252.5],
    ],
    rest: 32,
    does: 'tend',
  },
  cyclist: {
    path: [
      [-606, 247],
      [-603.1, 251.7],
    ],
    rest: 22,
    does: 'stretch',
  },
  student: {
    path: [
      [-338, 214],
      [-329, 215],
    ],
    rest: 30,
    does: 'text',
  },
}

const PACE = 1.25

export type Whereabouts = {
  x: number
  z: number
  turn: number
  speed: number
  does: MoveId | null
  /** Goes up with every stop, so the same gesture can start again. */
  round: number
}

const lengthOf = (path: Route['path']) =>
  path.reduce(
    (sum, [x, z], index) =>
      index
        ? sum + Math.hypot(x - path[index - 1][0], z - path[index - 1][1])
        : 0,
    0,
  )

/** The point that far along a path, and the way it goes there. */
function along(path: Route['path'], metres: number) {
  let left = metres
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1]
    const [bx, bz] = path[i]
    const length = Math.hypot(bx - ax, bz - az)
    if (left <= length || i === path.length - 1) {
      const share = Math.min(1, left / length)
      return {
        x: ax + (bx - ax) * share,
        z: az + (bz - az) * share,
        turn: Math.atan2(bx - ax, bz - az),
      }
    }
    left -= length
  }
  return { x: path[0][0], z: path[0][1], turn: 0 }
}

/**
 * Where someone is at a moment, in seconds. Worked out from the clock alone, so
 * both players meet the same people without anything being sent. Null while
 * grandma is not in the street.
 */
export function whereabouts(id: string, seconds: number): Whereabouts | null {
  if (id === 'grandma') {
    const her = herDay(seconds)
    return her.at === 'out' ? her.spot : null
  }
  if (!Object.hasOwn(ROUTES, id)) return null
  const { path, rest, does = null, faces, pace = PACE } = ROUTES[id]
  const length = lengthOf(path)
  const walk = length / pace
  const half = walk + rest
  const round = Math.floor(seconds / half)
  const into = seconds - round * half
  const back = round % 2 !== 0
  const metres = Math.min(length, into * pace)
  const at = along(path, back ? length - metres : metres)
  const walking = into < walk
  return {
    x: at.x,
    z: at.z,
    turn:
      faces && !walking
        ? Math.atan2(faces[0] - at.x, faces[1] - at.z)
        : at.turn + (back ? Math.PI : 0),
    speed: walking ? pace : 0,
    does: walking ? null : does,
    round,
  }
}
