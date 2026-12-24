import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Place } from './care.ts'
import { placeValidator } from './care.ts'
import { GAME_DAY } from './clock.ts'

/**
 * Washing the pet. It gets wet, then soaped, then rinsed, then dried. Water is
 * not for everybody, and a pet that has had enough of it leaves in a hurry.
 */

const SECOND = 1_000
const MINUTE = 60 * SECOND

export const toolValidator = v.union(
  v.literal('shower'),
  v.literal('shampoo'),
  v.literal('stroke'),
  v.literal('towel'),
)
export type Tool = Infer<typeof toolValidator>
export type Species = 'cat' | 'dog'

const washValidator = v.object({
  /** Whoever started it. */
  by: v.id('users'),
  since: v.number(),
  /** Nobody goes on with it after this. Every hand on the pet moves it. */
  until: v.number(),
  /** How wet it is, how much foam is on it and how scared it is, up to 100. */
  wet: v.number(),
  foam: v.number(),
  fear: v.object({ level: v.number(), at: v.number() }),
  /** It has had enough shampoo. What is left of it has to come off again. */
  soaped: v.boolean(),
  /** It has jumped out, and has not been brought back yet. */
  out: v.boolean(),
  /** How often it has done so. */
  escapes: v.number(),
})
export type Wash = Infer<typeof washValidator>

export const panicValidator = v.object({
  at: v.number(),
  /** Both browsers work out the same way through the flat from this. */
  seed: v.number(),
})

/** What each player did to it last, so that the other one sees it too. */
export const handsValidator = v.record(
  v.id('users'),
  v.object({
    tool: toolValidator,
    place: placeValidator,
    at: v.number(),
  }),
)

/** What a flat stores for washing the pet. Every field must be optional. */
export const home = v.object({
  now: v.optional(washValidator),
  panic: v.optional(panicValidator),
  hands: v.optional(handsValidator),
  /** Who ran into it in this panic. Once each is enough. */
  bumped: v.optional(v.array(v.id('users'))),
  // How much it minds water. Secret. Never return this from a public query.
  minds: v.optional(v.number()),
  /** Its last whole bath. */
  cleanAt: v.optional(v.number()),
  /** Let out wet. It dries by itself from then on. */
  damp: v.optional(v.object({ level: v.number(), at: v.number() })),
  /** The last time it used its claws, and on whom. */
  scratch: v.optional(v.object({ who: v.id('users'), at: v.number() })),
})
export type Bath = Infer<typeof home>

/** The wash that is going on, if somebody still is at it. */
export const washAt = (
  bath: Pick<Bath, 'now'> | undefined,
  now: number,
): Wash | null => (bath?.now && bath.now.until > now ? bath.now : null)

/** A bath nobody goes on with is over after this. */
export const ABANDONED_AFTER_MS = 2 * MINUTE
/** One hand counts this often. Faster ones are left out. */
export const WASH_EVERY_MS = 600

const between = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value))

// The steps

export type Step = 'wet' | 'soap' | 'rinse' | 'dry'
/** Shampoo on dry fur does nothing. */
const WET_ENOUGH_FOR_SHAMPOO = 70

export function stepOf({
  wet,
  foam,
  soaped,
}: Pick<Wash, 'wet' | 'foam' | 'soaped'>): Step {
  if (soaped) return foam > 0 ? 'rinse' : 'dry'
  return wet < WET_ENOUGH_FOR_SHAMPOO ? 'wet' : 'soap'
}

/** What the step needs. Stroking helps at any time. */
export const TOOL_FOR: Record<Step, Tool> = {
  wet: 'shower',
  soap: 'shampoo',
  rinse: 'shower',
  dry: 'towel',
}

const SHOWERS = 14
const LATHERS = 15
const RINSES = 17
const DRIES = 20

/** What one move of a hand does to the coat. */
export function coatAfterMove<T extends Pick<Wash, 'wet' | 'foam' | 'soaped'>>(
  wash: T,
  tool: Tool,
): T {
  switch (tool) {
    case 'shower':
      return {
        ...wash,
        wet: Math.min(100, wash.wet + SHOWERS),
        foam: Math.max(0, wash.foam - RINSES),
      }
    case 'shampoo': {
      if (wash.wet < WET_ENOUGH_FOR_SHAMPOO || wash.soaped) return wash
      const foam = Math.min(100, wash.foam + LATHERS)
      return { ...wash, foam, soaped: foam === 100 }
    }
    case 'towel':
      // Not over the foam.
      return wash.foam > 0
        ? wash
        : { ...wash, wet: Math.max(0, wash.wet - DRIES) }
    case 'stroke':
      return wash
  }
}

/** Washed, rinsed and dry. */
export const isDone = ({
  wet,
  foam,
  soaped,
}: Pick<Wash, 'wet' | 'foam' | 'soaped'>) => soaped && foam === 0 && wet === 0

// Fear of water

/** At this much it leaves. */
export const FLEES_AT_FEAR = 100
/** From here on you can see it. */
export const LOOKS_SCARED_AT = 45
const CALMS_PER_SECOND = 1.2

/** Most cats mind water a lot, and most dogs do not. `random` is Math.random. */
export function rollFearOfWater(
  species: Species,
  random: () => number,
): number {
  const hates = random() < (species === 'cat' ? 0.7 : 0.3)
  return hates ? 1 + random() * 0.5 : 0.25 + random() * 0.3
}

export const fearAt = ({ level, at }: Wash['fear'], now: number): number =>
  Math.max(0, level - (Math.max(0, now - at) / SECOND) * CALMS_PER_SECOND)

/** Even one that likes water sometimes gets it in the ear. */
const WATER_IN_EAR = { chance: 0.025, fear: 55 }

/** How scared it is after one more move of a hand. */
export function fearAfterMove(
  fear: Wash['fear'],
  {
    tool,
    place,
    minds,
    touch,
  }: {
    tool: Tool
    place: Place
    minds: number
    /** Where it loves a hand and where it hates one, if it knows by now. */
    touch?: { loves: Place; hates: Place }
  },
  now: number,
  random: () => number,
): Wash['fear'] {
  const level = fearAt(fear, now)
  const about = 0.7 + random() * 0.6
  const change = {
    shower: () =>
      minds * 10 * about +
      // Water in the face is the worst.
      (place === 'chin' || place === 'cheeks' ? minds * 5 : 0) +
      (random() < WATER_IN_EAR.chance ? WATER_IN_EAR.fear : 0),
    shampoo: () => minds * 5 * about,
    towel: () => -2,
    stroke: () =>
      place === touch?.hates ? 6 : place === touch?.loves ? -20 : -13,
  }[tool]()
  return { level: between(level + change, 0, FLEES_AT_FEAR), at: now }
}

// Panic

/** How long it races through the flat before it hides. */
export const RACES_FOR_MS = 13 * SECOND
/** How scared it still is when it stops. */
export const FEAR_AFTER_RACING = 75
/** How scared it is of the bath it has been in already. */
export const FEAR_BACK_IN_BATH = 40

export const isRacing = (
  bath: Pick<Bath, 'now' | 'panic'> | undefined,
  now: number,
) =>
  Boolean(
    bath?.panic && washAt(bath, now)?.out && now - bath.panic.at < RACES_FOR_MS,
  )

// Claws

const CLAWS = {
  cat: { hurts: 30, leaves: 0.65, grabbed: 0.55, kills: 0.5 },
  dog: { hurts: 16, leaves: 0.3, grabbed: 0.2, kills: 0.25 },
} as const

/** Whether it scratches whoever is washing it on its way out. */
export const scratchesLeaving = (species: Species, random: () => number) =>
  random() < CLAWS[species].leaves

/** Whether it scratches whoever picks it up. Waiting until it is calm helps. */
export const scratchesGrabbed = (
  species: Species,
  fear: number,
  random: () => number,
) => random() < CLAWS[species].grabbed * (fear / FEAR_AFTER_RACING)

/** What a scratch takes, and how likely the one after a warning is the last. */
export const claws = (species: Species) => CLAWS[species]

// After it

/** Clean fur stays clean for a day. Another bath before that is for the fun of it. */
export const isClean = (cleanAt: number | undefined, now: number) =>
  cleanAt !== undefined && now - cleanAt < GAME_DAY
export const CLEAN_JOY = 8
/** It was not asked. */
export const AFFECTION_FOR_ESCAPE = -3

const DRIES_IN = 3 * MINUTE
/** How wet it still is after it was let out. */
export const dampAt = (damp: Bath['damp'], now: number) =>
  damp ? Math.max(0, damp.level * (1 - (now - damp.at) / DRIES_IN)) : 0
