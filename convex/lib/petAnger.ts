import { v } from 'convex/values'
import type { GenericId, Infer } from 'convex/values'
import { findItem, itemName } from './catalog.ts'
import type { Deed } from './favourite.ts'

const SECOND = 1_000
const MINUTE = 60 * SECOND

const MAX = 100
const COOLS_PER_MINUTE = 4
const RELIEF = 12
export const PET_RELIEF_EVERY_MS = 20 * SECOND
export const PET_FURIOUS = 40
const MAX_GRUDGES = 4
const SAME_MS = 10 * SECOND

export const PET_GRUDGES = {
  refused: 18,
  box: 22,
  ignored: 8,
  partner: 14,
  enough: 10,
  picked: 40,
} as const
export type PetGrudgeKind = keyof typeof PET_GRUDGES

const petGrudgeValidator = v.object({
  kind: v.union(
    v.literal('refused'),
    v.literal('box'),
    v.literal('ignored'),
    v.literal('partner'),
    v.literal('enough'),
    v.literal('picked'),
  ),
  at: v.number(),
  itemId: v.optional(v.string()),
})
export type PetGrudge = Infer<typeof petGrudgeValidator>

export const petMoodValidator = v.object({
  level: v.number(),
  at: v.number(),
  grudges: v.array(petGrudgeValidator),
  relievedAt: v.optional(v.number()),
})
export type PetMood = Infer<typeof petMoodValidator>
export const petMoodsValidator = v.record(v.id('users'), petMoodValidator)
type PetMoods = Infer<typeof petMoodsValidator>

export const FOND: PetMood = { level: 0, at: 0, grudges: [] }

export const petAngerNow = (
  { level, at }: Pick<PetMood, 'level' | 'at'>,
  now: number,
) => Math.max(0, level - (Math.max(0, now - at) / MINUTE) * COOLS_PER_MINUTE)

export function annoyedBy(mood: PetMood, grudge: PetGrudge): PetMood {
  const last = mood.grudges.at(-1)
  if (last?.kind === grudge.kind && grudge.at - last.at < SAME_MS) return mood
  const level = petAngerNow(mood, grudge.at)
  return {
    ...mood,
    level: Math.min(MAX, level + PET_GRUDGES[grudge.kind]),
    at: grudge.at,
    grudges: [...(level > 0 ? mood.grudges : []), grudge].slice(-MAX_GRUDGES),
  }
}

export function soothed(mood: PetMood, by: number, now: number): PetMood {
  const before = petAngerNow(mood, now)
  if (before <= 0) return mood
  const level = Math.max(0, before - by)
  return level > 0 ? { ...mood, level, at: now } : { ...FOND, at: now }
}

export function ventedAt(mood: PetMood, now: number): PetMood {
  if (now - (mood.relievedAt ?? -Infinity) < PET_RELIEF_EVERY_MS) return mood
  const level = petAngerNow(mood, now)
  return {
    ...mood,
    level: Math.min(level, Math.max(1, level - RELIEF)),
    at: now,
    relievedAt: now,
  }
}

export const SOOTHES = { comes: 15, lap: MAX } as const

const DEEDS: Partial<Record<Deed, PetGrudgeKind | number>> = {
  refused: 'refused',
  enough: 'enough',
  loved: 30,
  played: 30,
  licked: 25,
  paw: 20,
  ate: 15,
  chased: 15,
  walked: 10,
  stroked: 6,
}

export function withPetMood(
  moods: PetMoods | undefined,
  userId: GenericId<'users'>,
  change: (mood: PetMood) => PetMood,
): PetMoods | undefined {
  const before = moods?.[userId] ?? FOND
  const after = change(before)
  return after === before ? moods : { ...moods, [userId]: after }
}

export function afterPetDeed(mood: PetMood, deed: Deed, now: number): PetMood {
  const does = DEEDS[deed]
  if (does === undefined) return mood
  return typeof does === 'number'
    ? soothed(mood, does, now)
    : annoyedBy(mood, { kind: does, at: now })
}

export function petGrudgeTitle(
  { kind, itemId }: PetGrudge,
  species: string,
  partnerName = 'your partner',
): string {
  const item = itemId ? findItem(itemId) : undefined
  switch (kind) {
    case 'refused':
      return 'Refused what you served.'
    case 'box':
      return `Took the box, not the ${item ? itemName(item, species) : 'toy'}.`
    case 'ignored':
      return 'Heard you call, and did not come.'
    case 'partner':
      return `Would rather be with ${partnerName}.`
    case 'enough':
      return 'Walked off while you stroked it.'
    case 'picked':
      return `Picked the lap of ${partnerName}.`
  }
}
