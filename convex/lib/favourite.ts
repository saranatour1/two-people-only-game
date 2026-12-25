import { v } from 'convex/values'
import type { GenericId, Infer } from 'convex/values'

export const WISHES = ['food', 'play', 'stroke'] as const
export type WishKind = (typeof WISHES)[number]
const wishKind = v.union(
  v.literal('food'),
  v.literal('play'),
  v.literal('stroke'),
)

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

const deedsValidator = v.record(v.string(), v.number())
export type Deeds = Infer<typeof deedsValidator>

export const wishValidator = v.object({
  kind: wishKind,
  from: v.number(),
})

const whyValidator = v.union(
  v.object({ kind: v.literal('mood') }),
  v.object({ kind: v.literal('bored') }),
  v.object({
    kind: v.literal('deed'),
    by: v.id('users'),
    deed: v.string(),
  }),
)

export const pickValidator = v.object({
  winner: v.id('users'),
  at: v.number(),
  why: whyValidator,
  deeds: v.record(v.id('users'), deedsValidator),
  brings: v.optional(v.string()),
})
export type Pick = Infer<typeof pickValidator>

export const home = v.object({
  met: v.optional(v.number()),
  wish: v.optional(wishValidator),
  deeds: v.optional(v.record(v.id('users'), deedsValidator)),
  pickingUntil: v.optional(v.number()),
  last: v.optional(pickValidator),
  streak: v.optional(v.number()),
  wins: v.optional(v.record(v.id('users'), v.number())),
  arrived: v.optional(v.array(v.string())),
})
export type Favourite = Infer<typeof home>

export const keeps = v.object({ arrived: v.optional(v.array(v.string())) })

const SECOND = 1_000
const MINUTE = 60 * SECOND

export const WISHES_A_DAY = 3
const HAPPY_AFTER_WISH_MS = 3 * MINUTE
const FIRST_HAPPY_MS = 45 * SECOND
const REST_AFTER_PICK_MS = 4 * MINUTE
export const MAKES_UP_ITS_MIND_MS = 9 * SECOND

const FIRST_WISH = { kind: 'food', from: 0 } as const

export const wishOf = ({ met = 0, wish }: Favourite = {}) =>
  met >= WISHES_A_DAY ? null : (wish ?? FIRST_WISH)

export const isTimeForSofa = ({ met = 0 }: Favourite = {}) =>
  met >= WISHES_A_DAY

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

const BROWSER_AHEAD_MS = 5 * SECOND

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
  if ((favourite.pickingUntil ?? 0) > now) return favourite
  const wish = wishOf(favourite)
  const grants = wish !== null && POINTS_FOR_DEEDS[deed].grants === wish.kind
  const granted = grants && wish.from <= now + BROWSER_AHEAD_MS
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

export function pointsFor(deed: string, count: number): number {
  if (!isDeed(deed)) return 0
  const { points, most } = POINTS_FOR_DEEDS[deed]
  return Math.sign(points) * Math.min(most, Math.abs(points) * count)
}

const total = (deeds: Deeds = {}) =>
  Object.entries(deeds).reduce((sum, [deed, n]) => sum + pointsFor(deed, n), 0)

const MAX_WHIM = 18
const BORED_PER_WIN_IN_A_ROW = 14
const MAX_LEAD = 36

export function pickFavourite(
  { deeds = {}, last, streak = 0 }: Favourite,
  players: readonly [GenericId<'users'>, GenericId<'users'>],
  now: number,
  random: () => number,
): Pick {
  const totals = players.map((id) => total(deeds[id]))
  const most = Math.min(...totals) + MAX_LEAD
  const scored = players.map((id, index) => {
    const liked = Math.min(most, totals[index]) + random() * MAX_WHIM
    const bored = last?.winner === id ? streak * BORED_PER_WIN_IN_A_ROW : 0
    return { id, honest: totals[index], liked, score: liked - bored }
  })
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
        : { kind: loser.liked > winner.liked ? 'bored' : 'mood' },
    deeds: Object.fromEntries(
      players.map((id) => [id, deeds[id] ?? {}]),
    ) as Pick['deeds'],
  }
}

type One = { id: GenericId<'users'>; deeds?: Deeds }

function mainReason(winner: One, loser: One): Pick['why'] {
  const pointsOf = ({ deeds = {} }: One, deed: string) =>
    pointsFor(deed, deeds[deed] ?? 0)
  const [most] = Object.keys({ ...winner.deeds, ...loser.deeds })
    .map((deed) => ({
      id: pointsFor(deed, 1) > 0 ? winner.id : loser.id,
      deed,
      size: pointsOf(winner, deed) - pointsOf(loser, deed),
    }))
    .sort((one, other) => other.size - one.size)
  return most && most.size > 0
    ? { kind: 'deed', by: most.id, deed: most.deed }
    : { kind: 'mood' }
}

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
    ...(last && !(leaver in last.deeds) && { last, streak }),
  }
}

export const wishesOf = ({ deeds }: Pick, id: GenericId<'users'>) =>
  deeds[id]?.wish ?? 0

const POSITIVE: Partial<Record<Deed, string>> = {
  wish: 'the wishes',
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

export function whyText(
  pick: Pick,
  nameOf: (id: string) => string,
  you?: GenericId<'users'>,
) {
  const { why, winner } = pick
  const loser = (Object.keys(pick.deeds) as Array<typeof winner>).find(
    (id) => id !== winner,
  )
  const hadMore =
    loser !== undefined && wishesOf(pick, loser) > wishesOf(pick, winner)
      ? `${loser === you ? 'You' : nameOf(loser)} made more wishes come true, but it`
      : null
  if (why.kind === 'bored')
    return `${hadMore ?? 'It'} wanted a different lap this time.`
  if (why.kind === 'mood' || !isDeed(why.deed))
    return hadMore ? `${hadMore} did not care.` : 'It felt like it.'
  if (why.by === winner) {
    const what = POSITIVE[why.deed] ?? 'something'
    return hadMore ? `${hadMore} liked ${what} more.` : `It was ${what}.`
  }
  const what = NEGATIVE[why.deed] ?? 'something'
  return hadMore
    ? `${hadMore} has not forgotten ${what}.`
    : `It has not forgotten ${what}, ${nameOf(why.by)}.`
}
