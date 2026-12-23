import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/** The Tiergarten: where its benches are, and what sitting on one does for you. */

const MINUTE = 60_000

export const ANIMALS = {
  deer: { german: 'Rothirsch', name: 'Red deer' },
  boar: { german: 'Wildschwein', name: 'Wild boar' },
  alpaca: { german: 'Alpaka', name: 'Alpaca' },
  bear: { german: 'Braunbär', name: 'Brown bear' },
  meerkat: { german: 'Erdmännchen', name: 'Meerkat' },
  owl: { german: 'Schneeeule', name: 'Snowy owl' },
  pond: { german: 'Otter und Enten', name: 'Otters and ducks' },
} as const
export type PenId = keyof typeof ANIMALS

export type Bench = {
  id: string
  /** What you look at from it. */
  sees: PenId
  /** Its middle, and the way it faces. */
  x: number
  z: number
  turn: number
}
const NORTH = Math.PI
const WEST = -Math.PI / 2

export const BENCHES: ReadonlyArray<Bench> = [
  { id: 'deer-west', sees: 'deer', x: -170, z: -87.8, turn: NORTH },
  { id: 'deer-east', sees: 'deer', x: -157, z: -87.8, turn: NORTH },
  { id: 'bear', sees: 'bear', x: -177.2, z: -75, turn: WEST },
  { id: 'boar', sees: 'boar', x: -174.5, z: -62.4, turn: 0 },
  { id: 'alpaca', sees: 'alpaca', x: -152.5, z: -62.4, turn: 0 },
  { id: 'meerkat', sees: 'meerkat', x: -143.2, z: -77.3, turn: NORTH },
  { id: 'owl', sees: 'owl', x: -143.6, z: -72.6, turn: 0 },
  { id: 'pond-east', sees: 'pond', x: -153.1, z: -75, turn: WEST },
  { id: 'pond-south', sees: 'pond', x: -163, z: -67.2, turn: NORTH },
]
/** Two people fit on one, this far from its middle. */
export const APART = 0.42

/** Each minute on a bench does you good, for three minutes. */
export const MINUTES = 3
export const EACH = { energy: 5, health: 5 } as const
/** What a minute beside each other takes off your anger. */
export const PEACE = 3
/** After that you are relaxed, and sitting is only nice. */
export const RELAXED_MS = 20 * MINUTE
/** Clocks and connections are never exact. */
const SLACK_MS = 1_500

/** How close to a bench you have to be. Browsers report late. */
const SITTING = 1.2
/** On one bench, or on the next one. */
export const BESIDE = 3

const restValidator = v.object({
  /** How many minutes have counted. */
  minutes: v.number(),
  /** When the last one ended, or when they sat down. */
  at: v.number(),
})
export type Rest = Infer<typeof restValidator>

/** What a flat stores for the Tiergarten. Every field must be optional. */
export const home = v.object({
  rests: v.optional(v.record(v.id('users'), restValidator)),
})
/** What a player takes along to their next flat for the Tiergarten. */
export const keeps = v.object({ rest: v.optional(restValidator) })

export const benchAt = ({ x, z }: { x: number; z: number }) =>
  BENCHES.find((bench) => Math.hypot(bench.x - x, bench.z - z) < SITTING) ??
  null

/** Whether they have had their three minutes, not long ago. */
export const isRelaxed = (rest: Rest | undefined, now: number) =>
  rest !== undefined && rest.minutes >= MINUTES && now - rest.at < RELAXED_MS

/** Sitting down. Minutes from a short while ago still count. */
export const satDown = (rest: Rest | undefined, now: number): Rest =>
  rest && isRelaxed(rest, now)
    ? rest
    : {
        minutes:
          rest && rest.minutes < MINUTES && now - rest.at < RELAXED_MS
            ? rest.minutes
            : 0,
        at: now,
      }

/** How long until the next minute counts. Null when there is none to come. */
export const nextMinute = (rest: Rest | undefined, now: number) =>
  !rest || rest.minutes >= MINUTES
    ? null
    : Math.max(0, rest.at + MINUTE - SLACK_MS - now)

/** What the diary says about a whole break. */
export const memory = (name: string, sees: PenId, other: string | null) =>
  other
    ? `${name} and ${other} sat in the Tiergarten until nothing was urgent anymore.`
    : `${name} sat in the Tiergarten and watched the ${WATCHED[sees]}.`
const WATCHED: Record<PenId, string> = {
  deer: 'deer',
  boar: 'wild boars',
  alpaca: 'alpacas',
  bear: 'bear',
  meerkat: 'meerkats',
  owl: 'owl, which watched back',
  pond: 'otters',
}
