import { ISLAND, POND, hillAt, islandAt } from './places.ts'

/**
 * Where every animal is at a moment. Worked out from the clock alone, so both
 * players see the same deer do the same thing without anything being sent.
 */

export type Species =
  | 'red-deer'
  | 'wild-boar'
  | 'alpaca'
  | 'brown-bear'
  | 'otter'
  | 'duck'
  | 'swan'
  | 'meerkat'
  | 'snowy-owl'
type Point = readonly [x: number, z: number]
export type Clip = 'Idle' | 'Walk' | 'Look' | 'Sniff' | 'Chew' | 'Sit' | 'Lie'

export type Stroll = {
  species: Species
  /** They go from one to the next, and from the last back to the first. */
  path: ReadonlyArray<Point>
  /** Metres a second. */
  pace: number
  /** Seconds they stay at each place, more or less. */
  rest: number
  /** What they do there, one after the other. */
  does: ReadonlyArray<Clip>
  /** Where in their day they begin, in seconds. */
  ahead: number
  size: number
  /** Makes a coat lighter, darker or redder. */
  coat: string
  /** The ground under them, where it is not flat. */
  ground?: (at: { x: number; z: number }) => number
}

/** Each keeps to its own part of the enclosure, so nobody walks through anybody. */
export const STROLLS: ReadonlyArray<Stroll> = [
  {
    species: 'red-deer',
    path: [
      [-181.8, -93],
      [-173.5, -92.6],
      [-172.8, -98.5],
      [-176.5, -98.2],
    ],
    pace: 0.95,
    rest: 15,
    does: ['Look', 'Idle', 'Look'],
    ahead: 0,
    size: 1.04,
    coat: '#e2ddd4',
  },
  {
    species: 'red-deer',
    path: [
      [-169.3, -92.6],
      [-161.6, -92.9],
      [-161.4, -101.4],
      [-168.6, -102],
    ],
    pace: 0.85,
    rest: 18,
    does: ['Idle', 'Look'],
    ahead: 31,
    size: 0.93,
    coat: '#cfc6ba',
  },
  {
    species: 'red-deer',
    path: [
      [-157.6, -92.8],
      [-149.6, -92.5],
      [-148.9, -94],
      [-157.4, -96.2],
      [-157.8, -101.6],
    ],
    pace: 0.9,
    rest: 16,
    does: ['Look', 'Look', 'Idle'],
    ahead: 12,
    size: 0.86,
    coat: '#efe4d2',
  },
  {
    species: 'wild-boar',
    path: [
      [-182.4, -58.2],
      [-181.4, -52],
      [-182, -46.8],
      [-182.6, -52.5],
    ],
    pace: 0.8,
    rest: 13,
    does: ['Sniff', 'Idle'],
    ahead: 8,
    size: 1,
    coat: '#ffffff',
  },
  {
    species: 'wild-boar',
    path: [
      [-176, -58.4],
      [-171.4, -58.5],
      [-167.4, -58],
      [-172.4, -56.4],
    ],
    pace: 0.7,
    rest: 14,
    does: ['Sniff', 'Sniff', 'Idle'],
    ahead: 0,
    size: 0.94,
    coat: '#d9c7b8',
  },
  {
    species: 'wild-boar',
    path: [
      [-167.2, -54.2],
      [-166.8, -47],
      [-169.4, -46.8],
      [-167.6, -50],
    ],
    pace: 0.75,
    rest: 12,
    does: ['Sniff'],
    ahead: 21,
    size: 0.78,
    coat: '#ffe3c4',
  },
  {
    species: 'alpaca',
    path: [
      [-161.4, -58.2],
      [-159.6, -53],
      [-161, -47],
      [-158.2, -47.4],
    ],
    pace: 0.75,
    rest: 17,
    does: ['Chew', 'Look'],
    ahead: 5,
    size: 1,
    coat: '#ffffff',
  },
  {
    species: 'alpaca',
    path: [
      [-157, -58.4],
      [-151.6, -58.2],
      [-151.4, -55.2],
      [-153.4, -56.6],
    ],
    pace: 0.7,
    rest: 20,
    does: ['Look', 'Chew'],
    ahead: 0,
    size: 0.95,
    coat: '#c9a184',
  },
  {
    species: 'alpaca',
    path: [
      [-144, -58.2],
      [-143.9, -53.4],
      [-147, -54.6],
    ],
    pace: 0.7,
    rest: 19,
    does: ['Chew', 'Idle', 'Look'],
    ahead: 26,
    size: 0.88,
    coat: '#84756c',
  },
  {
    species: 'brown-bear',
    path: [
      [-182.4, -78],
      [-182, -70.6],
      [-184.4, -66.6],
      [-184.4, -74],
    ],
    pace: 0.85,
    rest: 22,
    does: ['Lie', 'Idle'],
    ahead: 6,
    size: 1.05,
    coat: '#ffffff',
  },
  {
    species: 'otter',
    path: [
      [-165.2, -75.4],
      [-164.8, -74.5],
      [-164.2, -75.6],
    ],
    pace: 0.45,
    rest: 9,
    does: ['Sniff', 'Sit', 'Idle'],
    ahead: 0,
    size: 0.95,
    coat: '#ffffff',
    ground: islandAt,
  },
  {
    species: 'otter',
    path: [
      [-160.8, -75.3],
      [-161.4, -74.5],
      [-161.7, -75.7],
    ],
    pace: 0.45,
    rest: 11,
    does: ['Sit', 'Sniff'],
    ahead: 14,
    size: 0.85,
    coat: '#e9d6c4',
    ground: islandAt,
  },
]

export type Whereabouts = {
  x: number
  y: number
  z: number
  turn: number
  /** Metres a second, and a little while they turn on the spot. */
  speed: number
  does: Clip
}

/** How long they take to look the other way before they leave, in seconds. */
const TURNS_FOR_S = 2.2
/** And to get going, or to stop. */
const SPEEDS_UP_FOR_S = 0.9

const headingOf = ([ax, az]: Point, [bx, bz]: Point) =>
  Math.atan2(bx - ax, bz - az)
const ease = (share: number) => share * share * (3 - 2 * share)

type Leg = {
  from: Point
  to: Point
  length: number
  walk: number
  rest: number
}
const legsOf = ({ path, pace, rest }: Stroll): Array<Leg> =>
  path.map((from, index) => {
    const to = path[(index + 1) % path.length]
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    return {
      from,
      to,
      length,
      walk: length / pace + SPEEDS_UP_FOR_S,
      rest: rest * (0.75 + 0.5 * ((index * 0.618 + 0.3) % 1)),
    }
  })
const known = new Map<Stroll, { legs: Array<Leg>; day: number }>()
function dayOf(stroll: Stroll) {
  let found = known.get(stroll)
  if (!found) {
    const legs = legsOf(stroll)
    const day = legs.reduce((sum, { walk, rest }) => sum + walk + rest, 0)
    known.set(stroll, (found = { legs, day }))
  }
  return found
}

export function whereabouts(stroll: Stroll, seconds: number): Whereabouts {
  const { legs, day } = dayOf(stroll)
  let left = (((seconds + stroll.ahead) % day) + day) % day
  let index = 0
  while (
    index < legs.length - 1 &&
    left >= legs[index].walk + legs[index].rest
  ) {
    left -= legs[index].walk + legs[index].rest
    index++
  }
  const { from, to, length, walk, rest } = legs[index]
  const heading = headingOf(from, to)
  const at = (metres: number) => {
    const share = Math.min(1, metres / length)
    const spot = {
      x: from[0] + (to[0] - from[0]) * share,
      z: from[1] + (to[1] - from[1]) * share,
    }
    return { ...spot, y: stroll.ground?.(spot) ?? 0 }
  }
  if (left < walk) {
    const top = length / (walk - SPEEDS_UP_FOR_S)
    const slow = Math.min(left, walk - left, SPEEDS_UP_FOR_S) / SPEEDS_UP_FOR_S
    const metres =
      left < SPEEDS_UP_FOR_S
        ? (top * left * left) / (2 * SPEEDS_UP_FOR_S)
        : left > walk - SPEEDS_UP_FOR_S
          ? length - (top * (walk - left) ** 2) / (2 * SPEEDS_UP_FOR_S)
          : top * (left - SPEEDS_UP_FOR_S / 2)
    return { ...at(metres), turn: heading, speed: top * slow, does: 'Idle' }
  }
  const next = legs[(index + 1) % legs.length]
  const by = headingOf(next.from, next.to) - heading
  const turn = Math.atan2(Math.sin(by), Math.cos(by))
  const stood = left - walk
  const turning = Math.max(0, (stood - (rest - TURNS_FOR_S)) / TURNS_FOR_S)
  return {
    ...at(length),
    turn: heading + turn * ease(turning),
    speed: turning ? Math.min(0.35, stroll.pace / 2) * Math.abs(turn) * 0.6 : 0,
    does: turning ? 'Idle' : stroll.does[index % stroll.does.length],
  }
}

/** Birds on the pond, round and round the island. */
export type Swimmer = {
  species: 'duck' | 'swan'
  /** Metres from the island's shore line, and seconds for one round. */
  out: number
  round: number
  ahead: number
  size: number
  /** How deep it lies in the water. */
  deep: number
}
export const SWIMMERS: ReadonlyArray<Swimmer> = [
  { species: 'swan', out: 2.9, round: 150, ahead: 0, size: 1, deep: 0.3 },
  { species: 'swan', out: 2.9, round: 150, ahead: 11, size: 0.94, deep: 0.28 },
  { species: 'duck', out: 1.6, round: 95, ahead: 20, size: 1, deep: 0.13 },
  { species: 'duck', out: 1.7, round: 95, ahead: 24, size: 0.94, deep: 0.12 },
  { species: 'duck', out: 1.5, round: 95, ahead: 28.5, size: 0.9, deep: 0.12 },
  { species: 'duck', out: 1.6, round: 95, ahead: 72, size: 1, deep: 0.13 },
]

export function afloat(bird: Swimmer, seconds: number) {
  const path = (time: number) => {
    const share = (time + bird.ahead) / bird.round
    // They are in no hurry, and stop for a while now and then.
    const angle = share * Math.PI * 2 + 0.22 * Math.sin(share * Math.PI * 10)
    const sway = 0.25 * Math.sin(share * Math.PI * 14 + bird.ahead)
    return {
      x: POND.x + Math.cos(angle) * (ISLAND.rx + bird.out + sway),
      z: POND.z + Math.sin(angle) * (ISLAND.rz + bird.out + sway),
    }
  }
  const [now, soon] = [path(seconds), path(seconds + 0.6)]
  return { ...now, turn: Math.atan2(soon.x - now.x, soon.z - now.z) }
}

/** Those that stay where they are and only look around. */
export type Sitter = {
  species: 'meerkat' | 'snowy-owl'
  x: number
  y: number
  z: number
  turn: number
  size: number
}
/** Larger than life, or you would not see them from the bench. */
const meerkat = (x: number, z: number, turn: number, size: number): Sitter => ({
  species: 'meerkat',
  x,
  y: hillAt({ x, z }),
  z,
  turn,
  size,
})
export const SITTERS: ReadonlyArray<Sitter> = [
  meerkat(-143.3, -82.9, 0.1, 1.6),
  meerkat(-144.1, -82.2, -0.5, 1.45),
  meerkat(-142.5, -82, 0.6, 1.5),
  meerkat(-143.5, -81.4, 0.25, 1.1),
  meerkat(-141.2, -81.3, 0.9, 1.45),
  meerkat(-145.5, -81.1, -0.3, 1.55),
  {
    species: 'snowy-owl',
    x: -143.9,
    y: 1.42,
    z: -68.9,
    turn: Math.PI + 0.25,
    size: 1.3,
  },
]

/**
 * Which way a head points, in radians. It holds still, and then it is suddenly
 * somewhere else, as with everything that keeps watch.
 */
export function glance(seconds: number, seed: number, wide: number) {
  const every = 2.4 + (seed % 1.7)
  const at = seconds / every + seed
  const step = Math.floor(at)
  const pick = (index: number) => {
    const noise = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453
    return (noise - Math.floor(noise) - 0.5) * 2 * wide
  }
  const moved = Math.min(1, ((at - step) * every) / 0.35)
  return pick(step - 1) + (pick(step) - pick(step - 1)) * ease(moved)
}
