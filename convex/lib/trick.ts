import { v } from 'convex/values'
import type { GenericId, Infer } from 'convex/values'

/**
 * Giving paw, which the two of you teach the pet together. It lifts a paw now
 * and then, and learns something whenever it hears "Good!" at that very moment.
 * Once it can do it, it still only does it when it feels like it.
 */

const SECOND = 1_000

type Species = 'cat' | 'dog'

const userId = v.id('users')
type UserId = GenericId<'users'>

export const lessonValidator = v.object({
  by: userId,
  since: v.number(),
  /** Renewed for as long as they go on. */
  until: v.number(),
  /** The last lift that was praised. Each counts once. */
  heard: v.optional(v.number()),
  /** The last "Good!", so that both screens see what it did. */
  last: v.optional(v.object({ at: v.number(), right: v.boolean() })),
})
export type Lesson = Infer<typeof lessonValidator>

/** What a flat stores for this, as a part of `care`. */
export const trickValidator = v.object({
  /** How well it knows it, from 0 to 100. */
  knows: v.number(),
  /** Who taught it how much of that. */
  by: v.record(userId, v.number()),
  lesson: v.optional(lessonValidator),
  /** When it last learned something. */
  taughtAt: v.optional(v.number()),
  /** Somebody asked for its paw, and what they got. */
  show: v.optional(
    v.object({ by: userId, at: v.number(), gives: v.boolean() }),
  ),
})
export type Trick = Infer<typeof trickValidator>

export const NEW: Trick = { knows: 0, by: {} }
const ALL = 100
export const knowsIt = (trick: Trick | null | undefined) =>
  (trick?.knows ?? 0) >= ALL

// A lesson

/** How often it lifts its paw in one lesson. */
export const LIFTS_PER_LESSON = 5
/** It has to come and sit down first. */
const FIRST_LIFT_AFTER_MS = 4 * SECOND
/** How long the paw is up. A cat does not wait for you. */
const PAW_UP_MS = { cat: 0.95 * SECOND, dog: 1.25 * SECOND } as const
/** How long it is down in between. */
const PAUSE_BETWEEN_LIFTS_MS = {
  least: 1.5 * SECOND,
  more: 2 * SECOND,
} as const
/** A paw that has just come down still counts as up. */
const STILL_COUNTS_AS_UP_MS = 250
/** What one "Good!" at the right moment teaches it, and what a wrong one undoes. */
const LEARNED_PER_PRAISE = { cat: 9, dog: 14 } as const
const CONFUSES = 4
/** It wants no more school for this long, whoever teaches. */
export const RESTS_AFTER_LESSON_MS = 90 * SECOND

/** The same number between 0 and 1 for the same lift, on every screen. */
const steadyRandom = (since: number, lift: number) => {
  const value = Math.sin((since % 100_003) * 12.9898 + lift * 78.233) * 43_758.5
  return value - Math.floor(value)
}

/** When the paw goes up and down again, counted from 0. */
export function liftAt(since: number, lift: number, species: Species) {
  let from = since + FIRST_LIFT_AFTER_MS
  for (let before = 0; before < lift; before++)
    from +=
      PAW_UP_MS[species] +
      PAUSE_BETWEEN_LIFTS_MS.least +
      steadyRandom(since, before) * PAUSE_BETWEEN_LIFTS_MS.more
  return { from, until: from + PAW_UP_MS[species] }
}

/** When it has had enough of a lesson. */
export const lessonEnds = (since: number, species: Species) =>
  liftAt(since, LIFTS_PER_LESSON - 1, species).until + SECOND

/** Which lift is going on, or was until `late` ago. Null in between. */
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

/** Whether it is tired of learning. */
export const isTiredOfLearning = (
  trick: Trick | null | undefined,
  now: number,
) => now - (trick?.taughtAt ?? -Infinity) < RESTS_AFTER_LESSON_MS

/** Starting a lesson, or going on with it for `stays` more. */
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

/** "Good!" Null when it says nothing new: that paw was praised already. */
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

// Asking for it

/** It thinks about it for this long, and then it gives its paw or does not. */
export const THINKS_ABOUT_IT_MS = 2.2 * SECOND
/** All of it, until the paw is down again. */
export const WHOLE_TRICK_MS = 6.5 * SECOND
export const PAW_DOWN_MS = WHOLE_TRICK_MS - 0.8 * SECOND
/** Nobody asks more often than this. */
export const ASK_AGAIN_MS = 15 * SECOND

const WILLING = { cat: 0.6, dog: 0.8 } as const
/** What having taught all of it adds, and having taught nothing takes away. */
const BONUS_FOR_TEACHER = 0.15
/** It has just done that for you. */
const LESS_LIKELY_AGAIN = 0.2

/** What part of it somebody taught, from 0 to 1. Half when nobody is left. */
export function shareTaughtBy({ by }: Trick, userId: string): number {
  const all = Object.values(by).reduce((sum, one) => sum + one, 0)
  return all > 0 ? (by[userId as UserId] ?? 0) / all : 0.5
}

/** How likely it gives its paw to somebody. */
export function chanceItGivesPaw(
  trick: Trick,
  {
    userId,
    species,
    affection,
  }: {
    userId: UserId
    species: Species
    /** How much it loves the two of you, from 0 to 100. */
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

/** Without the one who moves out. The pet does not forget what it knows. */
export function trickWithout(trick: Trick, leaver: UserId): Trick {
  const { [leaver]: _gone, ...by } = trick.by
  return { knows: trick.knows, by, taughtAt: trick.taughtAt }
}
