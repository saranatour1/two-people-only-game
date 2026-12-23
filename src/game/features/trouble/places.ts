import type {
  CLUES,
  HIDEOUTS,
  OWNERS,
  WALLET_PLACES,
} from '../../../../convex/lib/trouble'

/** Where trouble happens. In town, `turn` faces the street. */
export type Stand = { x: number; z: number; turn: number }

/** In the flat: the tap under the sink, the puddles, and somebody's parcel. */
export const SINK = { x: 4.5, z: -4.37 }
export const PUDDLE_SPOTS = [
  { x: 4.3, z: -3.55, size: 0.62 },
  { x: 2.7, z: -3.3, size: 0.5 },
  { x: 2.2, z: -1.9, size: 0.56 },
  { x: 5.5, z: -0.7, size: 0.46 },
] as const
export const PARCEL_SPOT = { x: -5.75, z: 2.75 }

/** Your bike, against the wall of your house. */
export const RACK: Stand = { x: 25.7, z: 53.4, turn: 0 }

export const DOORS: Record<(typeof OWNERS)[number], Stand> = {
  baker: { x: 8, z: 40.1, turn: 1.61 },
  barista: { x: -40.8, z: 43.6, turn: 0.45 },
  founder: { x: -28.7, z: 29.3, turn: 0.58 },
  collector: { x: 18.2, z: 15.5, turn: -2.77 },
  tinkerer: { x: 2.4, z: 3.7, turn: -1.18 },
  dogwalker: { x: -6.5, z: 22.6, turn: 0.19 },
  pharmacist: { x: 26.3, z: 36.4, turn: 0.37 },
  student: { x: -6.7, z: 100.8, turn: -0.58 },
}

/** Where a wallet lies, and the place nearby that the map knows. */
export const WALLETS: Record<
  (typeof WALLET_PLACES)[number],
  { x: number; z: number; near: { x: number; z: number } }
> = {
  market: { x: 14, z: 46, near: { x: 21, z: 51 } },
  square: { x: -34, z: 64, near: { x: -44, z: 71 } },
  corner: { x: -15, z: 28, near: { x: -24, z: 36 } },
  lane: { x: 29, z: 24, near: { x: 33, z: 33 } },
}

type Step = Stand & {
  /** What E says there. */
  label: string
}
export const CLUE_SPOTS: Record<(typeof CLUES)[number], Step> = {
  bell: { x: 38.6, z: 14.2, turn: -2.91, label: 'Pick up the bell' },
  flyer: { x: -10.8, z: -6.9, turn: 1.83, label: 'Read the flyer' },
  basket: { x: -9.4, z: 117.2, turn: 0.89, label: 'Look in the basket' },
}
export const HIDEOUT_SPOTS: Record<(typeof HIDEOUTS)[number], Stand> = {
  yard: { x: -59.9, z: 52.9, turn: 0.44 },
  alley: { x: 45.6, z: 112.9, turn: 2.92 },
  corner: { x: -38, z: 73.6, turn: -1.79 },
}

/** A few steps in front of a place, so that you arrive looking at it. */
export const before = ({ x, z, turn }: Stand, by = 3) => ({
  x: x + Math.sin(turn) * by,
  z: z + Math.cos(turn) * by,
})

/** What each step of the hunt told you. The first is about the lock. */
export const HINTS = {
  bell: 'The lock was cut with garden shears. Somebody heard a bell fall off a bike, further into town.',
  flyer:
    'Next to it hangs a flyer: “Bike for sale, hardly mine.” There are more of them in town.',
  basket: 'Your basket was seen on its own, outside a house.',
} as const
export const SALE_HINT =
  'There is an address on the back. It says “cash only, no questions about the lock”.'
