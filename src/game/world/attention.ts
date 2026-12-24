import type { Vector3 } from 'three'
import type { Bond } from '../features/care/hand'
import type { Doing } from '../features/moves/moves'
import type { Mood as Face } from './blob/faces'
import type { Mood as PetMood } from './mood'

const NOTICES_PET_WITHIN_M = 2.6
const NOTICES_RACING_PET_WITHIN_M = 12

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

const MOVES_WITH_PET: ReadonlyArray<Doing['id']> = ['kneel', 'serve', 'tease']

export type Pet = {
  head: Vector3
  bond: Bond
  mood: PetMood
  races: boolean
  fear: number
}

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
    touches: boolean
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
  if (angry && pet.bond !== 'loves') return { sees: pet.head, mood: 'annoyed' }
  return { sees: pet.head, mood: faceFor(pet, isWithIt) }
}

function faceFor({ bond, mood, fear }: Pet, isWithIt: boolean): Face | null {
  if (mood === 'loved' || mood === 'played' || mood === 'atToys') return 'glad'
  if (mood === 'refused') return 'sad'
  if (!isWithIt) return null
  if (bond === 'cross') return 'sad'
  if (bond === 'hates' || bond === 'wary' || fear > 0.5) return 'worried'
  return bond === 'loves' ? 'glad' : 'tender'
}
