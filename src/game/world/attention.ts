import type { Vector3 } from 'three'
import type { Bond } from '../features/care/hand'
import type { Doing } from '../features/moves/moves'
import type { Mood as Face } from './blob/faces'
import type { Mood as PetMood } from './mood'

/** How close the pet is before people look at it, in metres. */
const NOTICES_PET_WITHIN_M = 2.6
/** Nobody misses a wet pet that runs through the flat. */
const NOTICES_RACING_PET_WITHIN_M = 12

/** These have their eyes on what they do. */
const MOVES_TOO_BUSY_TO_LOOK: ReadonlyArray<Doing['id']> = [
  'text',
  'sit-text',
  'phone',
  'sit-phone',
  'stir',
  'scrub',
  'sit-eat',
  'rummage',
  'dress',
  'toe',
  'lie',
]

/** These are all about the pet, wherever it is. */
const MOVES_WITH_PET: ReadonlyArray<Doing['id']> = ['kneel', 'serve', 'tease']

/** What there is to know about the pet, for people who look at it. */
export type Pet = {
  /** Where its head is, in the room. */
  head: Vector3
  bond: Bond
  mood: PetMood
  races: boolean
  /** How scared it is in the bath, from 0 to 1. */
  fear: number
}

/** What somebody looks at, and the face they make. */
export function attention(
  pet: Pet | null,
  {
    x,
    z,
    doing,
    touches,
    angry = false,
  }: {
    x: number
    z: number
    doing: Doing | null
    /** Their hand is on it. */
    touches: boolean
    /** At the pet, for something it did or would not do. */
    angry?: boolean
  },
): { sees: Vector3 | null; mood: Face | null } {
  const nothing = { sees: null, mood: null }
  if (!pet) return nothing
  const away = Math.hypot(pet.head.x - x, pet.head.z - z)
  if (pet.races)
    return away < NOTICES_RACING_PET_WITHIN_M && doing?.id !== 'toe'
      ? { sees: pet.head, mood: 'worried' }
      : nothing
  const shouts = angry && doing?.id === 'argue'
  const isWithIt =
    touches || shouts || (doing !== null && MOVES_WITH_PET.includes(doing.id))
  if (
    away > (isWithIt ? NOTICES_RACING_PET_WITHIN_M : NOTICES_PET_WITHIN_M) ||
    (doing && MOVES_TOO_BUSY_TO_LOOK.includes(doing.id))
  )
    return nothing
  if (shouts) return { sees: pet.head, mood: 'furious' }
  // Not for long, with a hand in that fur.
  if (angry && pet.bond !== 'loves') return { sees: pet.head, mood: 'annoyed' }
  return { sees: pet.head, mood: faceFor(pet, isWithIt) }
}

/** Only a hand on the pet, or something it just did, shows in a face. */
function faceFor({ bond, mood, fear }: Pet, isWithIt: boolean): Face | null {
  if (mood === 'loved' || mood === 'played' || mood === 'atToys') return 'glad'
  if (mood === 'refused') return 'sad'
  if (!isWithIt) return null
  if (bond === 'cross') return 'sad'
  if (bond === 'hates' || bond === 'wary' || fear > 0.5) return 'worried'
  return bond === 'loves' ? 'glad' : 'tender'
}
