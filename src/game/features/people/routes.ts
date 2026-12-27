import { timeAtHome } from '../../clock.ts'
import type { MoveId } from '../moves/moves'
import { REGULARS } from '../friday/places.ts'
import { lastFriday } from '../friday/time.ts'
import { herDay } from './grandma.ts'

type Point = readonly [x: number, z: number]
type Route = {
  path: ReadonlyArray<Point>
  rest: number
  does?: MoveId
  faces?: Point
  pace?: number
}

const GERLINDE = [-43.6, 74.4] as const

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
  round: number
  sits?: boolean
  isExpected?: boolean
}

const lengthOf = (path: Route['path']) =>
  path.reduce(
    (sum, [x, z], index) =>
      index
        ? sum + Math.hypot(x - path[index - 1][0], z - path[index - 1][1])
        : 0,
    0,
  )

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

const LEAVES_BEFORE_S = 150

function atRest(
  { path, rest, pace = PACE }: Route,
  leavesFrom: 'start' | 'end',
  after: number,
) {
  const walk = lengthOf(path) / pace
  const half = walk + rest
  const round = Math.floor(after / half)
  const isThere = (round % 2 === 0) === (leavesFrom === 'end')
  return isThere
    ? Math.max(after, round * half + walk)
    : (round + 1) * half + walk
}

function onFriday(id: string, seconds: number): Whereabouts | null {
  if (!Object.hasOwn(REGULARS, id)) return null
  const { leavesFrom, way } = REGULARS[id]
  const route = ROUTES[id]
  const { path, pace = PACE } = route
  const soon = (seconds + LEAVES_BEFORE_S) * 1000
  const aheadMs = timeAtHome(soon) - soon
  const friday = lastFriday(soon + aheadMs)
  const [from, to] = [friday.from - aheadMs, friday.to - aheadMs]
  const leaves = atRest(route, leavesFrom, from / 1000 - LEAVES_BEFORE_S)
  if (seconds < leaves) return null
  const there = [leavesFrom === 'end' ? path[path.length - 1] : path[0], ...way]
  const length = lengthOf(there)
  const goesBack = to / 1000
  const isBack = goesBack + length / pace
  if (seconds >= atRest(route, leavesFrom, isBack)) return null
  const isGoingBack = seconds >= goesBack
  const metres = isGoingBack
    ? length - (seconds - goesBack) * pace
    : (seconds - leaves) * pace
  const at = along(there, Math.min(length, Math.max(0, metres)))
  const sits = !isGoingBack && metres >= length
  return {
    x: at.x,
    z: at.z,
    turn: at.turn + (isGoingBack ? Math.PI : 0),
    speed: sits || metres < 0 ? 0 : pace,
    does: null,
    round: 0,
    sits,
    isExpected: true,
  }
}

export function whereabouts(id: string, seconds: number): Whereabouts | null {
  if (id === 'grandma') {
    const her = herDay(seconds)
    return her.at === 'out' ? her.spot : null
  }
  if (!Object.hasOwn(ROUTES, id)) return null
  const friday = onFriday(id, seconds)
  if (friday) return friday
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
    sits: false,
    isExpected: false,
  }
}
