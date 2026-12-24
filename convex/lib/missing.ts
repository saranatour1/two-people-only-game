import type { Doc } from '../_generated/dataModel'
import { GAME_HOUR } from './clock.ts'
import { isTimeForSofa } from './favourite.ts'
import { petPlace, washOf } from './pet.ts'
import { HIDEOUTS, roughly } from './walkies.ts'
import type { Lost, Trail } from './walkies.ts'

/**
 * The pet slips out of the front door, and somebody in town has seen it. Shared
 * by the server and the client. Hiding and being found is in walkies.ts.
 */

const MINUTE = 60_000
type Random = () => number

/** Longer than after a walk, because first you have to ask around. */
export const MISSING_LASTS_MS = 15 * MINUTE
/** Once a day in the game at most. */
const SLIPS_OUT_AGAIN_AFTER_MS = 24 * GAME_HOUR
/** It does not leave in the middle of dinner. */
const STAYS_WHILE_BUSY_MS = MINUTE

/** Whether it can slip out now. Never on the first evening. */
export function maySlipOut(
  home: Pick<
    Doc<'households'>,
    | 'petAt'
    | 'petName'
    | 'bath'
    | 'care'
    | 'favourite'
    | 'lastReaction'
    | 'walkies'
  >,
  now: number,
): boolean {
  const { favourite, care, lastReaction, walkies } = home
  return (
    petPlace(home).at === 'flat' &&
    favourite?.last !== undefined &&
    // You are both about to sit down for it.
    !isTimeForSofa(favourite) &&
    (care?.held?.until ?? 0) <= now &&
    washOf(home, now) === null &&
    now - (lastReaction?.at ?? 0) > STAYS_WHILE_BUSY_MS &&
    now - (walkies?.slippedAt ?? 0) > SLIPS_OUT_AGAIN_AFTER_MS
  )
}

/**
 * Everybody who can have seen it, which is who spends the day in the old town.
 * `saw` is what they say then, and `ask` how others send you to them.
 */
export const PET_WITNESSES: Record<string, { saw: string; ask: string }> = {
  grandma: {
    saw: 'It left by the front door, like a person, and went {way}. I wrote down the time.',
    ask: 'Ask Grandma Hilde. She writes everything down.',
  },
  baker: {
    saw: 'It looked at my rolls for a while. Then it went {way}.',
    ask: 'Ask Uwe. Up since two, and always at the window.',
  },
  caretaker: {
    saw: 'It walked past the bins and sorted nothing. It was heading {way}.',
    ask: 'Ask Herr Brammer. He knows who uses which door.',
  },
  barista: {
    saw: 'It judged my foam and left. It went {way}.',
    ask: 'Ask Mina. Everybody walks past those tables.',
  },
  founder: {
    saw: 'I offered it a job. It walked off, going {way}.',
    ask: 'Ask Jannik. Always outside, looking for a signal.',
  },
  dogwalker: {
    saw: 'Bismarck said hello. It did not. It went {way}.',
    ask: 'Ask Frau Osterloh. She has walked past everybody by now.',
  },
  pharmacist: {
    saw: 'It stood in the queue, and left before its turn. It went {way}.',
    ask: 'Ask Dr. Yilmaz. Nobody who reads that many crime novels misses a clue.',
  },
  gardener: {
    saw: 'It was in my beds. I said one word, and it went {way}. Quite fast.',
    ask: 'Ask Herr Petersen. He guards his beds.',
  },
}

/** What people say who have not seen it. */
export const NOT_SEEN: Record<string, string> = {
  grandma: 'I made coffee for one minute. One. And that is when it happens.',
  baker: 'I have been looking at dough since two. Nothing else.',
  caretaker: 'Not on my pavement. There is a sign.',
  barista: 'I have seen forty animals today. All of them in foam.',
  founder: 'I asked the AI. It says yours is in Portugal.',
  collector: 'Is it a rare one? Then I would have noticed.',
  tinkerer: 'Nothing on this frequency.',
  dogwalker: 'No. But Bismarck smells something, and he will not say what.',
  cyclist: 'At my speed, everything is a blur. One of them could be yours.',
  pharmacist: 'It is always in the last place. I would start there.',
  student: 'I would have heard it. I hear everything.',
  gardener: 'The beds are untouched. I checked twice.',
}

/** How many of them saw it. The last one knows where it is, more or less. */
export const CLUES_TO_FIND_IT = 3
/** How far off the area on the map is after each of them, in metres. */
const AREA_OFF_BY_M = [
  { least: 32, most: 45 },
  { least: 20, most: 30 },
  { least: 10, most: 20 },
] as const

/** Where a search begins: he is always outside the building. */
const FIRST_WITNESS = 'caretaker'

/** Picks who saw it, out of those who still talk to you. */
export function newTrail(
  willing: ReadonlyArray<string>,
  random: Random,
): Trail {
  const all = Object.keys(PET_WITNESSES)
  const talking = all.filter((id) => willing.includes(id))
  const left = talking.length >= CLUES_TO_FIND_IT ? [...talking] : [...all]
  const saw = Array.from(
    { length: CLUES_TO_FIND_IT },
    () => left.splice(Math.floor(random() * left.length), 1)[0],
  )
  return {
    saw,
    told: [],
    next: willing.includes(FIRST_WITNESS) ? FIRST_WITNESS : saw[0],
  }
}

/**
 * The trail after asking somebody. Whoever saw it says so, and everybody knows
 * somebody else to ask, as long as there is one who talks to you.
 */
export function afterAsking(
  trail: Trail,
  personId: string,
  willing: ReadonlyArray<string>,
): Trail {
  const { saw } = trail
  const told =
    saw.includes(personId) && !trail.told.includes(personId)
      ? [...trail.told, personId]
      : trail.told
  const next = saw.find((id) => !told.includes(id) && willing.includes(id))
  return { saw, told, next }
}

/** Whether you know where to look, and not only that it is gone. */
export const isAreaKnown = ({ trail, bolts }: Pick<Lost, 'trail' | 'bolts'>) =>
  !trail || trail.told.length > 0 || bolts > 0

/** The middle of the area on the map, which gets better with every clue. */
export const areaAfter = (clues: number, hideout: number, random: Random) =>
  roughly(
    HIDEOUTS[hideout],
    random,
    AREA_OFF_BY_M[Math.min(clues, CLUES_TO_FIND_IT) - 1],
  )

/** In front of your building, where it was seen first. */
export const FRONT_DOOR = { x: 24.3, z: 57.4 } as const
/** Clockwise from the north, which is up on the map. */
const COMPASS_WAYS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
] as const
/** Which way it went from your front door. */
export function wayTo({ x, z }: { x: number; z: number }) {
  const turn = Math.atan2(x - FRONT_DOOR.x, FRONT_DOOR.z - z)
  return COMPASS_WAYS[(Math.round((turn / (2 * Math.PI)) * 8) + 8) % 8]
}

/** What somebody answers, before it is put in the words of a flat. */
export function witnessLine(
  personId: string,
  { saw, next }: Trail,
  hideout: number,
): string {
  const line = saw.includes(personId)
    ? PET_WITNESSES[personId].saw.replace('{way}', wayTo(HIDEOUTS[hideout]))
    : NOT_SEEN[personId]
  return next ? `${line} ${PET_WITNESSES[next].ask}` : line
}
