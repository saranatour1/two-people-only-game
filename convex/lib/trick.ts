import { v } from 'convex/values'
import type { GenericId, Infer } from 'convex/values'

const SECOND = 1_000

type Species = 'cat' | 'dog'

const userId = v.id('users')
type UserId = GenericId<'users'>

export const lessonValidator = v.object({
  by: userId,
  since: v.number(),
  until: v.number(),
  heard: v.optional(v.number()),
  last: v.optional(v.object({ at: v.number(), right: v.boolean() })),
})
export type Lesson = Infer<typeof lessonValidator>

export const trickValidator = v.object({
  knows: v.number(),
  by: v.record(userId, v.number()),
  lesson: v.optional(lessonValidator),
  taughtAt: v.optional(v.number()),
  show: v.optional(
    v.object({ by: userId, at: v.number(), gives: v.boolean() }),
  ),
})
export type Trick = Infer<typeof trickValidator>

export const NEW: Trick = { knows: 0, by: {} }
const ALL = 100
export const knowsIt = (trick: Trick | null | undefined) =>
  (trick?.knows ?? 0) >= ALL

export const LIFTS_PER_LESSON = 5
const FIRST_LIFT_AFTER_MS = 4 * SECOND
const PAW_UP_MS = { cat: 0.95 * SECOND, dog: 1.25 * SECOND } as const
const PAUSE_BETWEEN_LIFTS_MS = {
  least: 1.5 * SECOND,
  more: 2 * SECOND,
} as const
const STILL_COUNTS_AS_UP_MS = 250
const LEARNED_PER_PRAISE = { cat: 9, dog: 14 } as const
const CONFUSES = 4
export const RESTS_AFTER_LESSON_MS = 90 * SECOND

const steadyRandom = (since: number, lift: number) => {
  const value = Math.sin((since % 100_003) * 12.9898 + lift * 78.233) * 43_758.5
  return value - Math.floor(value)
}

export function liftAt(since: number, lift: number, species: Species) {
  let from = since + FIRST_LIFT_AFTER_MS
  for (let before = 0; before < lift; before++)
    from +=
      PAW_UP_MS[species] +
      PAUSE_BETWEEN_LIFTS_MS.least +
      steadyRandom(since, before) * PAUSE_BETWEEN_LIFTS_MS.more
  return { from, until: from + PAW_UP_MS[species] }
}

export const lessonEnds = (since: number, species: Species) =>
  liftAt(since, LIFTS_PER_LESSON - 1, species).until + SECOND

export function liftNow(
  since: number,
  now: number,
  species: Species,
  late = 0,
): number | null {
  for (let lift = 0; lift < LIFTS_PER_LESSON; lift++) {
    const { from, until } = liftAt(since, lift, species)
    if (now >= from && now <= until + late) return lift
  }
  return null
}

export const lessonAt = (trick: Trick | null | undefined, now: number) =>
  trick?.lesson && trick.lesson.until > now ? trick.lesson : null

export const isTiredOfLearning = (
  trick: Trick | null | undefined,
  now: number,
) => now - (trick?.taughtAt ?? -Infinity) < RESTS_AFTER_LESSON_MS

export function withLesson(
  trick: Trick,
  by: UserId,
  now: number,
  stays: number,
): Trick {
  const lesson = lessonAt(trick, now)
  return {
    ...trick,
    lesson: {
      ...(lesson?.by === by ? lesson : { by, since: now }),
      until: now + stays,
    },
  }
}

export function afterPraise(
  trick: Trick,
  at: number,
  species: Species,
): { trick: Trick; right: boolean } | null {
  const { lesson, by, knows } = trick
  if (!lesson) return null
  const lift = liftNow(lesson.since, at, species, STILL_COUNTS_AS_UP_MS)
  if (lift !== null && lift <= (lesson.heard ?? -1)) return null
  const right = lift !== null
  const after = Math.max(
    0,
    Math.min(ALL, knows + (right ? LEARNED_PER_PRAISE[species] : -CONFUSES)),
  )
  return {
    right,
    trick: {
      ...trick,
      knows: after,
      by: right
        ? { ...by, [lesson.by]: (by[lesson.by] ?? 0) + after - knows }
        : by,
      taughtAt: at,
      lesson: {
        ...lesson,
        ...(right && { heard: lift }),
        last: { at, right },
      },
    },
  }
}

export const THINKS_ABOUT_IT_MS = 2.2 * SECOND
export const WHOLE_TRICK_MS = 6.5 * SECOND
export const PAW_DOWN_MS = WHOLE_TRICK_MS - 0.8 * SECOND
export const ASK_AGAIN_MS = 15 * SECOND

const WILLING = { cat: 0.6, dog: 0.8 } as const
const BONUS_FOR_TEACHER = 0.15
const LESS_LIKELY_AGAIN = 0.2

export function shareTaughtBy({ by }: Trick, userId: string): number {
  const all = Object.values(by).reduce((sum, one) => sum + one, 0)
  return all > 0 ? (by[userId as UserId] ?? 0) / all : 0.5
}

export function chanceItGivesPaw(
  trick: Trick,
  {
    userId,
    species,
    affection,
  }: {
    userId: UserId
    species: Species
    affection: number
  },
): number {
  const { show } = trick
  const chance =
    WILLING[species] +
    (shareTaughtBy(trick, userId) - 0.5) * 2 * BONUS_FOR_TEACHER +
    (affection - 50) / 500 -
    (show?.gives && show.by === userId ? LESS_LIKELY_AGAIN : 0)
  return Math.max(0.2, Math.min(0.95, chance))
}

export const showAt = (trick: Trick | null | undefined, now: number) =>
  trick?.show && now - trick.show.at < WHOLE_TRICK_MS ? trick.show : null

export function trickWithout(trick: Trick, leaver: UserId): Trick {
  const { [leaver]: _gone, ...by } = trick.by
  return { knows: trick.knows, by, taughtAt: trick.taughtAt }
}
