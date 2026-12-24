import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { GAME_DAY } from './clock.ts'
import type { Offence } from './health.ts'

/** Shared by the server and the client. Every time and price of the police. */
const SECOND = 1_000
const MINUTE = 60 * SECOND

export const JAIL_MS = 5 * MINUTE
/** What a well played tune takes off, and how often that works in one night. */
export const TUNE_SHORTENS_JAIL_MS = 15 * SECOND
export const MAX_TUNES = 4
/** Bail costs this for every minute left that has begun. */
export const BAIL_PER_MINUTE = 6
export const MAX_BAIL = 30

/** So many points, and the police come. Each offence brings its own weight. */
export const VISIT_FROM_POINTS = 4
/** After this long, nobody remembers. */
export const FORGOTTEN_AFTER_MS = GAME_DAY
/** Time between the last straw and the doorbell. */
export const TURN_UP_MS = 40 * SECOND
export const VISIT_MS = 2 * MINUTE
/**
 * Then they wait a little longer, to see who is really still there. Less than
 * `CLOSED_MS`, or whoever closed the game at the last moment would be gone.
 */
export const VISIT_GRACE_MS = 45 * SECOND
export const FINE_PER_POINT = 5
export const MIN_FINE = 10
export const MAX_FINE = 40
/** A bad excuse, or a door that stays shut, makes it dearer. */
export const FINE_TIMES_WHEN_ANNOYED = 1.5
export const MAX_ANNOYED_FINE = 60
export const MAX_EXCUSES = 2
export const COVER_CHANCE = 0.55

export const CAUGHT_CHANCE = 0.35
/** Whoever rings a bell has this long to get off the landing. */
export const TIME_TO_RUN_OFF_LANDING_MS = 5 * SECOND
export const GRANDMA_CHANCE = 0.3
/** Loud music is an offence once it has played this long, and stops by itself. */
export const NOISE_AFTER_MS = 15 * SECOND
/** After the first bang on the wall. Then the caretaker comes up the stairs. */
export const CARETAKER_AFTER_MS = 12 * SECOND
export const MUSIC_MS = MINUTE
export const MAX_CONES = 3
export const MAX_MARKS = 60
/** The town washes the power box again. */
export const PAINT_WASHED_OFF_MS = 30 * MINUTE

/** How long until someone can do the same thing again. */
export const OFFENCE_COOLDOWNS = {
  steal: 10 * MINUTE,
  bell: MINUTE,
  cone: 3 * MINUTE,
  paint: 10 * MINUTE,
  music: MINUTE,
} as const
export type Crime = keyof typeof OFFENCE_COOLDOWNS

type OffenceRule = { weight: number; text: string }
const OFFENCES: Record<string, OffenceRule> = {
  shoplifting: { weight: 2, text: 'Shoplifting' },
  'caught-shoplifting': { weight: 4, text: 'Shoplifting, badly' },
  'bell-prank': { weight: 1, text: 'Ringing and running' },
  noise: { weight: 1, text: 'Loud music' },
  'noise-at-night': { weight: 3, text: 'Loud music in quiet hours' },
  'cone-theft': { weight: 1, text: 'A missing traffic cone' },
  graffiti: { weight: 2, text: 'A cat on a power box' },
  insult: { weight: 1, text: 'Insulting a neighbour' },
  lying: { weight: 1, text: 'Lying to an officer' },
  wallet: { weight: 2, text: 'Keeping the cash from a lost wallet' },
  parcel: { weight: 2, text: 'Opening somebody else’s parcel' },
  tax: { weight: 2, text: 'A creative tax return' },
  bike: { weight: 1, text: 'Taking a bike without a receipt' },
  // Enough for a visit on its own, because somebody has called them.
  fishing: { weight: VISIT_FROM_POINTS, text: 'Fishing without a licence' },
  poaching: { weight: 5, text: 'Fishing in the Tiergarten' },
  pile: { weight: 1, text: 'Leaving it for others to step in' },
  // From people in the street, on top of what it was. See witnesses.ts.
  'told-on': { weight: 2, text: 'Seen by somebody with a phone' },
  suspicious: { weight: 1, text: 'Looking suspicious in public' },
}
/** For what other features report, which this list may not know. */
const UNKNOWN_OFFENCE: OffenceRule = {
  weight: 2,
  text: 'Something they will not name',
}

export const offenceRule = (kind: string): OffenceRule =>
  Object.hasOwn(OFFENCES, kind) ? OFFENCES[kind] : UNKNOWN_OFFENCE

/** What is still held against someone. */
export const stillHeldAgainst = (
  offences: Array<Offence> | undefined,
  now: number,
) => (offences ?? []).filter(({ at }) => now - at < FORGOTTEN_AFTER_MS)

export const heatOf = (offences: Array<Offence> | undefined, now: number) =>
  stillHeldAgainst(offences, now).reduce(
    (sum, { kind }) => sum + offenceRule(kind).weight,
    0,
  )

export const fineFor = (heat: number) =>
  Math.min(MAX_FINE, Math.max(MIN_FINE, heat * FINE_PER_POINT))
export const dearer = (fine: number) =>
  Math.min(MAX_ANNOYED_FINE, Math.round(fine * FINE_TIMES_WHEN_ANNOYED))

/** What it costs to get someone out now. Nothing once their time is up. */
export const bailFor = (leftMs: number) =>
  Math.min(MAX_BAIL, Math.ceil(Math.max(0, leftMs) / MINUTE) * BAIL_PER_MINUTE)

export const coolingDown = (
  done: Record<string, number> | undefined,
  crime: Crime,
  now: number,
) => now - (done?.[crime] ?? -Infinity) < OFFENCE_COOLDOWNS[crime]

const berlinHour = (now: number) =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(now),
  )
/** At night, and from one to three. Herr Brammer has a sign about it. */
export function isQuietTime(now: number) {
  const hour = berlinHour(now)
  return hour >= 22 || hour < 6 || (hour >= 13 && hour < 15)
}

/** `fits` are the offences an excuse makes sense for. */
export const EXCUSES = [
  { id: 'pet', text: 'The pet did it', fits: ['noise', 'noise-at-night'] },
  {
    id: 'paying',
    text: 'I was going to pay',
    fits: ['shoplifting', 'caught-shoplifting'],
  },
  { id: 'art', text: 'It is art', fits: ['graffiti', 'cone-theft'] },
  { id: 'wind', text: 'That was the wind', fits: ['bell-prank'] },
  { id: 'twin', text: 'I have a twin', fits: ['lying'] },
  { id: 'boot', text: 'I only wanted the boot', fits: ['fishing', 'poaching'] },
  { id: 'app', text: 'An app told me to', fits: [] },
] as const satisfies ReadonlyArray<{
  id: string
  text: string
  fits: ReadonlyArray<string>
}>
export type ExcuseId = (typeof EXCUSES)[number]['id']
const GOOD_EXCUSE = 0.7
const BAD_EXCUSE = 0.25

export function excuseChance(id: string, kinds: ReadonlyArray<string>) {
  const excuse = EXCUSES.find((one) => one.id === id)
  if (!excuse) return 0
  const fits: ReadonlyArray<string> = excuse.fits
  return kinds.some((kind) => fits.includes(kind)) ? GOOD_EXCUSE : BAD_EXCUSE
}

/** Three to choose from, and always one that suits what happened, if any does. */
export function offeredExcuses(
  kinds: ReadonlyArray<string>,
  random: () => number,
): Array<ExcuseId> {
  const shuffled = EXCUSES.map((one) => ({ one, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ one }) => one.id)
  const best = shuffled.find((id) => excuseChance(id, kinds) === GOOD_EXCUSE)
  const three = best
    ? [best, ...shuffled.filter((id) => id !== best).slice(0, 2)]
    : shuffled.slice(0, 3)
  // Not always in first place, or everyone would notice.
  return shuffled.filter((id) => three.includes(id))
}

export const NOTES = 5
/** The tune to repeat: the same for the player and the server, one note longer each time. */
export function tuneFor(seed: number, round: number): Array<number> {
  let state = ((Math.floor(seed) + round * 7919) % 2147483646) + 1
  return Array.from({ length: 4 + round }, () => {
    state = (state * 16807) % 2147483647
    return state % NOTES
  })
}

export const visitValidator = v.object({
  /** Also tells one visit from the next. */
  at: v.number(),
  suspect: v.id('users'),
  kinds: v.array(v.string()),
  fine: v.number(),
  opened: v.boolean(),
  excuses: v.array(v.string()),
  /** How many of them did not work. */
  failed: v.number(),
  /** The partner lied for them, or told on them. Either works once. */
  partner: v.optional(v.union(v.literal('lied'), v.literal('told'))),
})
export type Visit = Infer<typeof visitValidator>

/** What a player reads next, because it happened while they did something else. */
const newsValidator = v.object({ text: v.string(), at: v.number() })

const doneValidator = v.record(v.string(), v.number())

/** The harmonica: how many tunes went well, and the last one played. */
const cellValidator = v.object({
  /** The end of the sentence they were played in. A new one starts over. */
  until: v.number(),
  tunes: v.number(),
  notes: v.array(v.number()),
  at: v.number(),
})

const playerValidator = v.object({
  done: v.optional(doneValidator),
  news: v.optional(newsValidator),
  cell: v.optional(cellValidator),
})

/** Which tune comes next for someone who sits until `jailUntil`. */
export const nextTune = (
  cell: PolicePlayer['cell'],
  jailUntil: number,
): { round: number; notes: Array<number> } => {
  const round = cell?.until === jailUntil ? cell.tunes : 0
  return { round, notes: tuneFor(cell?.at ?? jailUntil, round) }
}

/** What a flat stores for the police. Every field must be optional. */
export const home = v.object({
  visit: v.optional(visitValidator),
  music: v.optional(v.object({ by: v.id('users'), at: v.number() })),
  cones: v.optional(v.number()),
  paintedAt: v.optional(v.number()),
  marks: v.optional(v.number()),
  players: v.optional(v.record(v.id('users'), playerValidator)),
})
export type PoliceHome = Infer<typeof home>
export type PolicePlayer = Infer<typeof playerValidator>

/** What a player takes along to their next flat for the police. */
export const keeps = v.object({
  done: v.optional(doneValidator),
  cell: v.optional(cellValidator),
})
