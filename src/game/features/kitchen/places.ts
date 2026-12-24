import type { Block } from '../../world/levels'
import type { Seat } from '../../world/seats'
import type { Spot } from '../../world/spot'

/** Where everything in the kitchen is, in metres. */

export type At = readonly [x: number, y: number, z: number]
export type StoreId = 'fridge' | 'cupboard' | 'pantry'

/** Something with a door. Its shelves are measured from `at`. */
type Store = {
  at: At
  name: string
  /** Where you press E. */
  spot: Pick<Spot, 'x' | 'z' | 'y' | 'away'>
  /** Where you stand while you look, beside what the camera sees. */
  stand: { x: number; z: number; turn: number }
  /** Where you stand to put something in, out of the way of the door. */
  front: { x: number; z: number; turn: number }
  eye: At
  look: At
}
export const STORES: Record<StoreId, Store> = {
  fridge: {
    at: [1, 0, -4.62],
    name: 'fridge',
    spot: { x: 1.14, z: -3.9, y: 2.15 },
    stand: { x: 1.7, z: -3.82, turn: -2.35 },
    front: { x: 1.42, z: -3.7, turn: -2.7 },
    eye: [1.12, 1.72, -2.3],
    look: [1.04, 1.24, -4.5],
  },
  cupboard: {
    at: [3.27, 1.6, -4.98],
    name: 'cupboard',
    spot: { x: 3.27, z: -4.05, y: 2.7 },
    stand: { x: 3.85, z: -4.02, turn: -2.6 },
    front: { x: 3.3, z: -3.98, turn: Math.PI },
    eye: [3.3, 2.3, -2.6],
    look: [3.3, 2.06, -4.8],
  },
  // Between the fridge and the hood.
  pantry: {
    at: [1.8, 1.6, -4.98],
    name: 'pantry',
    spot: {
      x: 1.72,
      z: -4.05,
      y: 2.7,
      // Whoever cooks beside it means the stove.
      away: ({ x, z }) => Math.hypot(x - 1.72, z + 4.05) + 0.15,
    },
    stand: { x: 2.55, z: -4.02, turn: -2.6 },
    front: { x: 2, z: -3.98, turn: Math.PI },
    eye: [1.83, 2.3, -2.6],
    look: [1.83, 2.06, -4.8],
  },
}
export const STORE_IDS = Object.keys(STORES) as Array<StoreId>

/** How wide they are inside, and where their shelves are. */
export const FRIDGE = { wide: 0.7, high: 1.9, deep: 0.7, freezer: 0.62 }
export const FRIDGE_SHELVES = [0.69, 0.99, 1.27, 1.55] as const
export const CUPBOARD = { wide: 0.6, high: 0.95, deep: 0.34 }
export const PANTRY = { ...CUPBOARD, wide: 0.86 }
/** The pantry hangs beside it and has the same ones. */
export const CUPBOARD_SHELVES = [0.02, 0.255, 0.475, 0.705] as const

/** Where something stands, and how many of it you can see. */
type Pile = {
  store: StoreId
  at: At
  /** Where the second, third and so on go, from the first. */
  more?: ReadonlyArray<At>
  turn?: number
  /** On its back, with its top to the left. */
  lies?: true
  /** Of what your mouse has to hit, all of them together. */
  size: readonly [width: number, height: number]
}
const behind = (count: number, step: number): Array<At> =>
  Array.from({ length: count }, (_, index) => [0, 0, -step * (index + 1)])

const [LOW, MIDDLE, HIGH, TOP] = FRIDGE_SHELVES
const [BOTTOM, CENTRE, PET_SHELF, UPPER] = CUPBOARD_SHELVES
export const PILES: Record<string, Pile> = {
  butter: {
    store: 'fridge',
    at: [-0.2, TOP, 0.12],
    more: [[0, 0.051, 0]],
    size: [0.14, 0.12],
  },
  cheese: {
    store: 'fridge',
    at: [0, TOP, 0.12],
    more: [
      [0, 0.069, 0],
      [0, 0.138, 0],
    ],
    size: [0.18, 0.2],
  },
  ham: {
    store: 'fridge',
    at: [0.2, TOP, 0.1],
    more: [[0, 0.035, 0]],
    size: [0.17, 0.09],
  },
  raw: {
    store: 'fridge',
    at: [0.25, HIGH, 0.12],
    more: behind(1, 0.2),
    size: [0.14, 0.1],
  },
  // Nose first, between the bottles and the meat.
  salmon: {
    store: 'fridge',
    at: [0.02, HIGH, 0.14],
    more: [
      [0, 0.026, 0],
      [0, 0.052, 0],
    ],
    turn: Math.PI / 2,
    size: [0.1, 0.12],
  },
  fish: {
    store: 'fridge',
    at: [0.12, HIGH, 0.14],
    more: [
      [0, 0.026, 0],
      [0, 0.052, 0],
    ],
    turn: Math.PI / 2,
    size: [0.1, 0.12],
  },
  egg: {
    store: 'fridge',
    at: [-0.24, MIDDLE + 0.012, 0.16],
    more: [
      [0.065, 0, 0],
      [0.13, 0, 0],
      [0, 0, -0.065],
      [0.065, 0, -0.065],
      [0.13, 0, -0.065],
    ],
    size: [0.21, 0.1],
  },
  // End first, like the fish.
  sausage: {
    store: 'fridge',
    at: [0, MIDDLE, 0.14],
    more: [
      [0, 0.046, 0],
      [0, 0.092, 0],
    ],
    turn: Math.PI / 2,
    size: [0.09, 0.14],
  },
  milk: {
    store: 'fridge',
    at: [0.13, MIDDLE, 0.12],
    more: [
      [0.1, 0, 0],
      [0.05, 0, -0.1],
    ],
    size: [0.2, 0.23],
  },
  tomato: {
    store: 'fridge',
    at: [-0.18, LOW, 0.14],
    more: [
      [0.095, 0, 0.01],
      [0.045, 0, -0.085],
      [0.19, 0, -0.01],
      [0.14, 0, -0.09],
      [0.05, 0.06, -0.03],
    ],
    size: [0.32, 0.14],
  },
  quark: {
    store: 'fridge',
    at: [0.13, LOW, 0.14],
    more: [
      [0, 0.078, 0],
      [0, 0, -0.11],
    ],
    size: [0.11, 0.16],
  },
  beer: {
    store: 'fridge',
    at: [-0.24, HIGH, 0.16],
    more: [
      [0.085, 0, 0],
      [0.17, 0, 0],
      [0, 0, -0.1],
      [0.085, 0, -0.1],
      [0.17, 0, -0.1],
    ],
    size: [0.25, 0.25],
  },
  wine: {
    store: 'fridge',
    at: [0.24, LOW, 0.14],
    more: behind(1, 0.1),
    size: [0.1, 0.28],
  },
  plates: { store: 'cupboard', at: [-0.15, BOTTOM, 0.17], size: [0.26, 0.09] },
  glasses: {
    store: 'cupboard',
    at: [0.07, BOTTOM, 0.18],
    size: [0.18, 0.15],
  },
  cutlery: {
    store: 'cupboard',
    at: [-0.21, CENTRE, 0.18],
    size: [0.12, 0.09],
  },
  candle: { store: 'cupboard', at: [-0.08, CENTRE, 0.17], size: [0.1, 0.2] },
  noodles: {
    store: 'cupboard',
    at: [0.05, CENTRE, 0.2],
    more: behind(2, 0.06),
    size: [0.1, 0.2],
  },
  flour: {
    store: 'cupboard',
    at: [0.19, CENTRE, 0.19],
    more: behind(1, 0.09),
    size: [0.13, 0.18],
  },
  bread: {
    store: 'cupboard',
    at: [-0.15, UPPER, 0.18],
    more: behind(1, 0.11),
    size: [0.27, 0.12],
  },
  potato: { store: 'cupboard', at: [0.085, UPPER, 0.2], size: [0.18, 0.12] },
  onion: {
    store: 'cupboard',
    at: [0.22, UPPER, 0.22],
    more: [
      [0, 0, -0.09],
      [-0.04, 0.06, -0.045],
    ],
    size: [0.11, 0.14],
  },
  kibble: { store: 'cupboard', at: [0.219, BOTTOM, 0.18], size: [0.12, 0.18] },
  // A shelf of its own, at the height of your eyes.
  tuna: {
    store: 'cupboard',
    at: [-0.205, PET_SHELF, 0.2],
    more: [[0, 0.056, 0], ...behind(1, 0.14)],
    size: [0.13, 0.12],
  },
  pate: {
    store: 'cupboard',
    at: [-0.068, PET_SHELF, 0.2],
    more: [
      [0, 0.035, 0],
      [0, 0.07, 0],
    ],
    size: [0.13, 0.11],
  },
  stew: {
    store: 'cupboard',
    at: [0.07, PET_SHELF, 0.22],
    more: behind(2, 0.07),
    size: [0.13, 0.19],
  },
  vet: {
    store: 'cupboard',
    at: [0.205, PET_SHELF, 0.2],
    more: behind(1, 0.14),
    size: [0.13, 0.15],
  },
  // Along the edge, where they hide nothing.
  cream: {
    store: 'cupboard',
    at: [-0.06, PET_SHELF + 0.008, 0.302],
    more: [
      [0.16, 0, 0],
      [0.32, 0, 0],
    ],
    lies: true,
    size: [0.44, 0.035],
  },
  apple: {
    store: 'pantry',
    at: [-0.27, BOTTOM, 0.2],
    more: behind(1, 0.14),
    size: [0.18, 0.15],
  },
  carrot: {
    store: 'pantry',
    at: [0, BOTTOM, 0.21],
    more: behind(1, 0.11),
    size: [0.21, 0.09],
  },
  mushroom: {
    store: 'pantry',
    at: [0.27, BOTTOM, 0.21],
    more: behind(1, 0.12),
    size: [0.16, 0.09],
  },
  rice: {
    store: 'pantry',
    at: [-0.27, CENTRE, 0.2],
    more: [[0.11, 0, 0], ...behind(2, 0.07)],
    size: [0.21, 0.18],
  },
  lentils: {
    store: 'pantry',
    at: [0, CENTRE, 0.2],
    more: [[0.11, 0, 0], ...behind(2, 0.07)],
    size: [0.21, 0.18],
  },
  kraut: {
    store: 'pantry',
    at: [0.29, CENTRE, 0.2],
    more: behind(1, 0.1),
    size: [0.1, 0.15],
  },
  sardines: {
    store: 'pantry',
    at: [-0.27, PET_SHELF, 0.2],
    more: [
      [0, 0.032, 0],
      [0, 0.064, 0],
    ],
    size: [0.17, 0.12],
  },
  mousse: {
    store: 'pantry',
    at: [-0.03, PET_SHELF, 0.2],
    more: [
      [0, 0.054, 0],
      [0, 0, -0.14],
    ],
    size: [0.13, 0.13],
  },
  cheeseCream: {
    store: 'pantry',
    at: [0.31, PET_SHELF + 0.008, 0.24],
    more: [
      [0, 0.016, 0],
      [0, 0.032, 0],
    ],
    lies: true,
    size: [0.3, 0.07],
  },
  crickets: {
    store: 'pantry',
    at: [-0.2, UPPER, 0.18],
    more: behind(1, 0.1),
    size: [0.15, 0.2],
  },
  caviar: {
    store: 'pantry',
    at: [0.17, UPPER, 0.2],
    more: [[0, 0.056, 0], ...behind(1, 0.14)],
    size: [0.12, 0.12],
  },
}
/** Bags of pet food are bigger than people's. */
export const PET_FOOD_SCALE: Readonly<Record<string, number>> = {
  kibble: 0.42,
  tuna: 0.55,
  pate: 0.52,
  stew: 0.66,
  vet: 0.5,
  raw: 0.42,
  cream: 0.62,
  cheeseCream: 0.62,
  sardines: 0.62,
  mousse: 0.55,
  crickets: 0.5,
  caviar: 0.7,
}

/** The middle of the table top, and the chairs that the table is set for. */
export const TABLE: At = [3.9, 0.75, -1.7]
/**
 * Beside the other end of the table, clear of the chairs. What counts is how far
 * its edge is, or plates in your hands would go back into the cupboard behind you.
 */
export const TABLE_SPOT = {
  x: 3.9,
  z: -1.7,
  y: 1.5,
  reach: 0.95,
  away: (you: { x: number; z: number }) =>
    Math.hypot(
      Math.max(Math.abs(you.x - 3.9) - 0.8, 0),
      Math.max(Math.abs(you.z + 1.7) - 0.9, 0),
    ),
}
export const PLACES_LAID = [
  { x: 0.42, z: 0.26, turn: 0 },
  { x: 0.42, z: -0.26, turn: Math.PI },
] as const
/** Shopping that nobody has put away yet waits here, before the parcels. */
export const BAG_AT = { x: -6.4, z: 4.68 }
/** The pan on its burner, and between the plates. */
export const PAN_AT: At = [2.21, 0.9, -4.54]
/** The bottom of the sink under the tap, and how far the water falls. */
export const TAP = { at: [4.46, 0.735, -4.72], falls: 0.335 } as const
export const SERVED_AT: At = [0.42, 0, 0]
/** Where you stand to stir, with your right hand in front of the pan. */
export const COOK_AT = { x: 2.02, z: -3.98, turn: Math.PI }
/** Where you stand to wash up. */
export const SINK_AT = { x: 4.27, z: -3.98, turn: Math.PI }
export const STOVE_SPOT = { x: 2.4, z: -3.95, y: 1.8, reach: 1 }
/** Between the plates, and at the end where nobody sits. */
export const CANDLE_AT: At = [0.08, 0, 0]
export const LOOSE: ReadonlyArray<At> = [
  [-0.3, 0, -0.32],
  [0.05, 0, 0.26],
  [0.05, 0, -0.26],
  [-0.62, 0, 0.16],
  [-0.62, 0, -0.16],
  [-0.3, 0, 0.32],
]

export const DINING = 'dining'
/** The two chairs at the end with room for plates. */
export const DINING_SEATS: ReadonlyArray<Seat> = [1, -1].map((side) => ({
  id: `${DINING}-${side > 0 ? 0 : 1}`,
  place: 'flat',
  group: DINING,
  pose: 'sit',
  x: 4.3 + side * 0.03,
  z: -1.7 + side * 0.71,
  turn: side > 0 ? Math.PI : 0,
  y: 0.04,
  leave: [
    { x: 5, z: -1.7 + side * 0.9 },
    { x: 4.3, z: -1.7 + side * 1.3 },
  ],
}))

/** What the open door of the fridge takes up. */
export const OPEN_DOOR: Block = { x: 0.68, z: -3.95, w: 0.1, d: 0.62 }
