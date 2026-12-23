import type {
  CLUES,
  HIDEOUTS,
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
/** Herr Brammer, just inside your front door. */
export const CALLER = { x: -6.45, z: 3.9, turn: Math.PI / 2 }
export const PARCEL_SPOT = { x: -5.75, z: 2.75 }

/** Your bike, against the wall of your house. */
export const RACK: Stand = { x: 25.7, z: 53.4, turn: 0 }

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
export const before = ({ x, z, turn }: Stand, by = 2.4) => ({
  x: x + Math.sin(turn) * by,
  z: z + Math.cos(turn) * by,
})

/** What you make of each clue. The first is what is left of the lock. */
export const FINDS = {
  lock: 'Cut with garden shears. Whoever did it went further into town, and lost something on the way.',
  bell: 'Your bell. It fell off where somebody took the corner too fast.',
  flyer: '“Bike for sale, hardly mine.” It is a bad photo of your good bike.',
  basket: 'Your basket. Somebody left it out with a sign that says “free”.',
} as const
export const SALE_HINT =
  'With it is an address, “cash only, no questions about the lock”.'
