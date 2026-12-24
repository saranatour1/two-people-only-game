import { v } from 'convex/values'
import type { GenericId, Infer } from 'convex/values'

/**
 * Who the pet loves more. During an evening it wishes for a few things and
 * remembers who did what. Then both sit down on the sofa, and it picks a lap.
 */

/** What it asks for with a picture over its head. */
export const WISHES = ['food', 'play', 'stroke'] as const
export type WishKind = (typeof WISHES)[number]
const wishKind = v.union(
  v.literal('food'),
  v.literal('play'),
  v.literal('stroke'),
)

/**
 * What it remembers. `points` is what one is worth, and `most` what all of the
 * same kind are worth in one evening, so nobody wins by doing one thing often.
 */
const POINTS_FOR_DEEDS = {
  wish: { points: 14, most: 42, grants: null },
  loved: { points: 24, most: 36, grants: 'food' },
  ate: { points: 10, most: 20, grants: 'food' },
  refused: { points: -9, most: 27, grants: null },
  played: { points: 20, most: 30, grants: 'play' },
  box: { points: 14, most: 28, grants: 'play' },
  chased: { points: 10, most: 20, grants: 'play' },
  walked: { points: 15, most: 30, grants: 'play' },
  found: { points: 15, most: 15, grants: null },
  stroked: { points: 2, most: 24, grants: 'stroke' },
  licked: { points: 6, most: 12, grants: null },
  paw: { points: 6, most: 12, grants: null },
  chore: { points: 5, most: 15, grants: null },
  hated: { points: -4, most: 20, grants: null },
  enough: { points: -8, most: 24, grants: null },
  bathed: { points: -10, most: 20, grants: null },
  gotUp: { points: -12, most: 24, grants: null },
  scolded: { points: -6, most: 12, grants: null },
} as const satisfies Record<
  string,
  { points: number; most: number; grants: WishKind | null }
>
export type Deed = keyof typeof POINTS_FOR_DEEDS
const isDeed = (id: string): id is Deed => Object.hasOwn(POINTS_FOR_DEEDS, id)

/** How often each player did what this evening, by the name of the deed. */
const deedsValidator = v.record(v.string(), v.number())
export type Deeds = Infer<typeof deedsValidator>

export const wishValidator = v.object({
  kind: wishKind,
  /** It thinks of it then, and not before. */
  from: v.number(),
})

/** What made it choose. `mood` when it had no good reason at all. */
const whyValidator = v.union(
  v.object({ kind: v.literal('mood') }),
  v.object({
    kind: v.literal('deed'),
    /** Something its favourite did, or the other one should not have done. */
    by: v.id('users'),
    deed: v.string(),
  }),
)

export const pickValidator = v.object({
  winner: v.id('users'),
  at: v.number(),
  why: whyValidator,
  deeds: v.record(v.id('users'), deedsValidator),
  /** What arrived in the flat that evening. One of ARRIVALS. */
  brings: v.optional(v.string()),
})
export type Pick = Infer<typeof pickValidator>

/** What a flat stores for this. Every field must be optional. */
export const home = v.object({
  /** How many wishes came true this evening. */
  met: v.optional(v.number()),
  wish: v.optional(wishValidator),
  // Secret until it has picked. Only ever return the caller's own.
  deeds: v.optional(v.record(v.id('users'), deedsValidator)),
  /** It sits in front of the sofa and makes up its mind until then. */
  pickingUntil: v.optional(v.number()),
  last: v.optional(pickValidator),
  /** How many evenings in a row it has picked the same one. */
  streak: v.optional(v.number()),
  wins: v.optional(v.record(v.id('users'), v.number())),
  /** What the evenings have brought so far. See lib/arrivals.ts. */
  arrived: v.optional(v.array(v.string())),
})
export type Favourite = Infer<typeof home>

/** What a player takes along to their next flat. This pet stays here, but not the car. */
export const keeps = v.object({ arrived: v.optional(v.array(v.string())) })

const SECOND = 1_000
const MINUTE = 60 * SECOND

/** So many wishes make an evening. */
export const WISHES_A_DAY = 3
/** How long it is happy after a wish. Shorter on the first evening. */
const HAPPY_AFTER_WISH_MS = 3 * MINUTE
const FIRST_HAPPY_MS = 45 * SECOND
/** After it has picked, nothing counts for a while but the lap. */
const REST_AFTER_PICK_MS = 4 * MINUTE
/** How long it looks from one to the other. */
export const MAKES_UP_ITS_MIND_MS = 9 * SECOND

/** The first thing a new pet wants is food, and at once. */
const FIRST_WISH = { kind: 'food', from: 0 } as const

/** What it wants, or will want in a moment. Null once it has had enough wishes. */
export const wishOf = ({ met = 0, wish }: Favourite = {}) =>
  met >= WISHES_A_DAY ? null : (wish ?? FIRST_WISH)

/** Whether it is time for the sofa. */
export const isTimeForSofa = ({ met = 0 }: Favourite = {}) =>
  met >= WISHES_A_DAY

/**
 * The evening as one of the two may see it. What the other one did stays a
 * secret until the pet has picked.
 */
export const eveningFor = (
  favourite: Favourite,
  userId: GenericId<'users'>,
) => ({
  wish: wishOf(favourite),
  met: favourite.met ?? 0,
  ready: isTimeForSofa(favourite),
  pickingUntil: favourite.pickingUntil ?? null,
  mine: favourite.deeds?.[userId] ?? {},
  last: favourite.last ?? null,
  streak: favourite.streak ?? 0,
  wins: favourite.wins ?? {},
})

/** Something else than last time. Not food for a pet that will be full. */
export function nextWish(
  before: WishKind | null,
  isFull: boolean,
  from: number,
  random: () => number,
): Infer<typeof wishValidator> {
  const kinds = WISHES.filter(
    (kind) => kind !== before && !(isFull && kind === 'food'),
  )
  return { kind: kinds[Math.floor(random() * kinds.length)], from }
}

/** A browser whose clock is a little ahead shows a wish too early. */
const BROWSER_AHEAD_MS = 5 * SECOND

/**
 * The evening after somebody did something. Only what it wishes for right now
 * comes true, or one of you could guess all three before the other sees one.
 */
export function afterDeed(
  before: Favourite | undefined,
  {
    userId,
    deed,
    now,
    isFull,
  }: { userId: GenericId<'users'>; deed: Deed; now: number; isFull: boolean },
  random: () => number,
): Favourite {
  const favourite = before ?? {}
  // It is looking at both of you. Too late for a treat.
  if ((favourite.pickingUntil ?? 0) > now) return favourite
  const wish = wishOf(favourite)
  const grants = wish !== null && POINTS_FOR_DEEDS[deed].grants === wish.kind
  const granted = grants && wish.from <= now + BROWSER_AHEAD_MS
  // It has eaten before it could ask, and would now wait until it is hungry.
  const eaten = grants && !granted && wish.kind === 'food' && isFull
  const mine = { ...favourite.deeds?.[userId] }
  mine[deed] = (mine[deed] ?? 0) + 1
  if (granted) mine.wish = (mine.wish ?? 0) + 1
  const met = (favourite.met ?? 0) + (granted ? 1 : 0)
  return {
    ...favourite,
    deeds: { ...favourite.deeds, [userId]: mine },
    met,
    ...(eaten && { wish: nextWish('food', isFull, wish.from, random) }),
    ...(granted && {
      wish:
        met >= WISHES_A_DAY
          ? undefined
          : nextWish(
              wish.kind,
              isFull,
              now + (favourite.last ? HAPPY_AFTER_WISH_MS : FIRST_HAPPY_MS),
              random,
            ),
    }),
  }
}

/** What all of one kind are worth. */
export function pointsFor(deed: string, count: number): number {
  if (!isDeed(deed)) return 0
  const { points, most } = POINTS_FOR_DEEDS[deed]
  return Math.sign(points) * Math.min(most, Math.abs(points) * count)
}

const total = (deeds: Deeds = {}) =>
  Object.entries(deeds).reduce((sum, [deed, n]) => sum + pointsFor(deed, n), 0)

/** Nobody can be sure of it. */
const MAX_WHIM = 18
/** What everyone it has picked last time starts behind, for each time in a row. */
const BORED_PER_WIN_IN_A_ROW = 14
/**
 * More than this ahead is not worth more. It is why even somebody who does
 * everything better has lost the lap again after four evenings at most.
 */
const MAX_LEAD = 36

/** Picks one of the two. `random` gives numbers from 0 to 1, like Math.random. */
export function pickFavourite(
  { deeds = {}, last, streak = 0 }: Favourite,
  players: readonly [GenericId<'users'>, GenericId<'users'>],
  now: number,
  random: () => number,
): Pick {
  const totals = players.map((id) => total(deeds[id]))
  const most = Math.min(...totals) + MAX_LEAD
  const scored = players.map((id, index) => ({
    id,
    honest: totals[index],
    score:
      Math.min(most, totals[index]) +
      random() * MAX_WHIM -
      (last?.winner === id ? streak * BORED_PER_WIN_IN_A_ROW : 0),
  }))
  const [winner, loser] = scored.sort((one, other) => other.score - one.score)
  return {
    winner: winner.id,
    at: now,
    why:
      winner.honest > loser.honest
        ? mainReason(
            { id: winner.id, deeds: deeds[winner.id] },
            { id: loser.id, deeds: deeds[loser.id] },
          )
        : { kind: 'mood' },
    deeds: Object.fromEntries(
      players.map((id) => [id, deeds[id] ?? {}]),
    ) as Pick['deeds'],
  }
}

type One = { id: GenericId<'users'>; deeds?: Deeds }

/** The one thing that mattered most: good by the winner, or bad by the other. */
function mainReason(winner: One, loser: One): Pick['why'] {
  const about = ({ id, deeds = {} }: One, sign: 1 | -1) =>
    Object.entries(deeds)
      // A wish is always something else as well, which says more.
      .filter(([deed]) => deed !== 'wish')
      .map(([deed, count]) => ({
        id,
        deed,
        size: sign * pointsFor(deed, count),
      }))
  const [most] = [...about(winner, 1), ...about(loser, -1)].sort(
    (one, other) => other.size - one.size,
  )
  return most && most.size > 0
    ? { kind: 'deed', by: most.id, deed: most.deed }
    : { kind: 'mood' }
}

/** The next evening, with a clean slate for both. */
export function afterPick(
  favourite: Favourite,
  picked: Pick,
  isFull: boolean,
  random: () => number,
): Favourite {
  const { winner, at } = picked
  return {
    arrived: favourite.arrived,
    met: 0,
    wish: nextWish(null, isFull, at + REST_AFTER_PICK_MS, random),
    last: picked,
    streak: favourite.last?.winner === winner ? (favourite.streak ?? 1) + 1 : 1,
    wins: {
      ...favourite.wins,
      [winner]: (favourite.wins?.[winner] ?? 0) + 1,
    },
  }
}

/** Without the one who moves out. The pet does not talk about them again. */
export function withoutLeaver(
  { deeds, wins, last, streak, ...rest }: Favourite,
  leaver: GenericId<'users'>,
): Favourite {
  const { [leaver]: _deeds, ...otherDeeds } = deeds ?? {}
  const { [leaver]: _wins, ...otherWins } = wins ?? {}
  return {
    met: rest.met,
    wish: rest.wish,
    arrived: rest.arrived,
    deeds: otherDeeds,
    wins: otherWins,
    // It names both of them, whoever won.
    ...(last && !(leaver in last.deeds) && { last, streak }),
  }
}

const POSITIVE: Partial<Record<Deed, string>> = {
  loved: 'the good food',
  ate: 'dinner',
  played: 'the toy',
  box: 'the box',
  chased: 'the thread',
  walked: 'the walk',
  found: 'the rescue',
  stroked: 'all the stroking',
  licked: 'that little tube',
  paw: 'holding hands',
  chore: 'the tidy flat',
}
const NEGATIVE: Partial<Record<Deed, string>> = {
  refused: 'what was in the bowl',
  hated: 'where that hand went',
  enough: 'being stroked for too long',
  bathed: 'the bath',
  gotUp: 'being thrown off that lap',
  scolded: 'being shouted at',
}

/** Why it picked, in one short sentence. */
export function whyText({ why, winner }: Pick, nameOf: (id: string) => string) {
  if (why.kind === 'mood' || !isDeed(why.deed)) return 'It felt like it.'
  return why.by === winner
    ? `It was ${POSITIVE[why.deed] ?? 'something'}.`
    : `It has not forgotten ${NEGATIVE[why.deed] ?? 'something'}, ${nameOf(why.by)}.`
}
