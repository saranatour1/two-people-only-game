import { v } from 'convex/values'
import type { Infer } from 'convex/values'

export const home = v.object({
  last: v.optional(v.object({ by: v.id('users'), at: v.number() })),
  toldAt: v.optional(v.number()),
})
export type Home = Infer<typeof home>

export const PLATFORMS = {
  koloss: [{ x: 2506, z: -4416, reach: 30 }],
  kalmar: [{ x: 2387, z: -4421, reach: 15 }],
  nachtflug: [{ x: 2356, z: -4548.6, reach: 16 }],
  freifall: [{ x: 2310, z: -4516, reach: 14 }],
  riesenrad: [{ x: 2371.6, z: -4394.5, reach: 13 }],
  kettenflieger: [{ x: 2482, z: -4380, reach: 16 }],
  windjammer: [{ x: 2190.5, z: -4366, reach: 12 }],
  karussell: [{ x: 2142, z: -4345, reach: 13 }],
  heidebahn: [
    { x: 2142.3, z: -4426, reach: 14 },
    { x: 2485.5, z: -4475, reach: 14 },
  ],
  wildwasser: [{ x: 2321.5, z: -4323.6, reach: 13 }],
} as const
export type RideId = keyof typeof PLATFORMS
const RIDE_IDS = Object.keys(PLATFORMS) as Array<RideId>

const COASTERS: ReadonlyArray<RideId> = ['koloss', 'kalmar', 'nachtflug']
export const isCoaster = (ride: RideId) => COASTERS.includes(ride)

type Names = { name: string; partner: string }
export const DIARY: Record<RideId, (names: Names) => string> = {
  koloss: ({ name, partner }) =>
    `${name} and ${partner} rode the big roller coaster in the Heide Park. Both say the other one screamed.`,
  kalmar: ({ name, partner }) =>
    `${name} and ${partner} dropped straight into the lake in the Heide Park, side by side. The squid was not amused.`,
  nachtflug: ({ name, partner }) =>
    `${name} and ${partner} flew over the woods of the Heide Park with nothing under their feet.`,
  freifall: ({ name, partner }) =>
    `${name} and ${partner} fell off a very high tower in the Heide Park, on purpose.`,
  riesenrad: ({ name, partner }) =>
    `${name} and ${partner} sat at the top of the Ferris wheel in the Heide Park and looked at everything.`,
  kettenflieger: ({ name, partner }) =>
    `${name} and ${partner} flew round and round in the Heide Park and nearly held hands.`,
  windjammer: ({ name, partner }) =>
    `${name} and ${partner} went to sea in the Heide Park, forwards and backwards.`,
  karussell: ({ name, partner }) =>
    `${name} and ${partner} rode two white horses in the Heide Park.`,
  heidebahn: ({ name, partner }) =>
    `${name} and ${partner} took the little train round the Heide Park and waved at everybody.`,
  wildwasser: ({ name, partner }) =>
    `${name} and ${partner} took a raft through the Heide Park. One of them came back much wetter.`,
}
export const RIDE_EASES_ANGER = 6

const RODE_TOGETHER_WITHIN_MS = 15_000
const SHORTEST_ROUND_MS = 30_000
const DIARY_LINE_EVERY_MS = 6 * 60 * 60_000

export const rideAt = (
  spot: { place: string; x: number; z: number } | null | undefined,
): RideId | null =>
  spot?.place === 'town'
    ? (RIDE_IDS.find((ride) =>
        PLATFORMS[ride].some(
          ({ x, z, reach }) => Math.hypot(spot.x - x, spot.z - z) < reach,
        ),
      ) ?? null)
    : null

export function afterRide(
  { last, toldAt }: Home,
  {
    by,
    ride,
    theirs,
    now,
  }: {
    by: NonNullable<Home['last']>['by']
    ride: RideId
    theirs: RideId | null
    now: number
  },
): { home: Home; together: boolean; tells: boolean } | null {
  if (last?.by === by && now - last.at < SHORTEST_ROUND_MS) return null
  const together =
    last !== undefined &&
    last.by !== by &&
    now - last.at < RODE_TOGETHER_WITHIN_MS &&
    (theirs === null || theirs === ride)
  const isWritten =
    isCoaster(ride) && now - (toldAt ?? 0) <= DIARY_LINE_EVERY_MS
  const tells = together && !isWritten
  return {
    home: {
      last: { by, at: now },
      toldAt: tells && isCoaster(ride) ? now : toldAt,
    },
    together,
    tells,
  }
}
