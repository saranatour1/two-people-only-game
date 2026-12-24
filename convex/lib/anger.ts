import { v } from 'convex/values'
import { findItem, itemName } from './catalog.ts'
import { petMoodsValidator } from './petAnger.ts'

const SECOND = 1_000
const MINUTE = 60 * SECOND

export const MAX_ANGER = 100
/** Points that go away by themselves every minute. */
const COOLS_PER_MINUTE = 1
/** Points that acting it out takes away, and how often it helps. */
const RELIEF_POINTS = 12
export const RELIEF_EVERY_MS = 20 * SECOND
/** From here on a cloud hangs over their head. */
export const FURIOUS_FROM = 50
/** Older stories make room for new ones. */
const MAX_GRUDGES = 8
/** From this price on, an order needs explaining. */
export const BIG_SPENDING_FROM = 38

/** How long the other one has to answer open arms. */
export const HUG_OFFER_MS = 30 * SECOND
/** How long it takes until the other browser has seen somebody's pose. */
const PARTNER_SEES_POSE_AFTER_MS = 1.5 * SECOND
/** How long a replay stays on for the other one to watch. */
export const REPLAY_SHOWN_MS = 2 * MINUTE
/** Hugs and gifts go no further than this, in metres. */
export const ARMS_LENGTH = 2.2
/** Between two people who hug, and to the side, so that no noses meet. */
const HUG_GAP_M = 0.29
const HUG_SIDE = 0.1

/** What someone can be angry about, and how angry it makes them. */
export const GRUDGES = {
  /** Served something the pet refused. */
  food: 15,
  /** Bought a toy, and the pet took the box. */
  toy: 20,
  /** Ordered something expensive. */
  spent: 15,
  /** Woke them up. */
  woke: 35,
  slam: 10,
  pillow: 10,
  /** Let the pet run off. */
  lost: 30,
  /** Sent their piece back to the start, just before it was home. */
  kicked: 12,
  /** Nothing at all. That is the problem. */
  nothing: 30,
} as const
export type GrudgeKind = keyof typeof GRUDGES

export const GIFTS = {
  flowers: { name: 'Flowers', price: 9, helps: 40 },
  chocolates: { name: 'Chocolates', price: 6, helps: 25 },
} as const
export type GiftId = keyof typeof GIFTS

/** Ways to say sorry. One of them makes it worse. */
export const SORRIES = {
  mine: { text: 'It was my fault. I am sorry.', adds: 0 },
  pet: { text: 'The pet made me do it. Sorry.', adds: 0 },
  feel: { text: 'I am sorry that you feel that way.', adds: 15 },
} as const
export type SorryId = keyof typeof SORRIES

const grudgeKind = v.union(
  v.literal('food'),
  v.literal('toy'),
  v.literal('spent'),
  v.literal('woke'),
  v.literal('slam'),
  v.literal('pillow'),
  v.literal('lost'),
  v.literal('kicked'),
  v.literal('nothing'),
)
export const giftValidator = v.union(
  v.literal('flowers'),
  v.literal('chocolates'),
)
export const sorryValidator = v.union(
  v.literal('mine'),
  v.literal('pet'),
  v.literal('feel'),
)
const pointValidator = v.object({ x: v.number(), z: v.number() })
const standValidator = v.object({
  x: v.number(),
  z: v.number(),
  turn: v.number(),
})

/** Something the partner did. `itemId` is what they bought or served. */
export const grudgeValidator = v.object({
  id: v.string(),
  kind: grudgeKind,
  at: v.number(),
  itemId: v.optional(v.string()),
})

/** How one player feels about the other. Levels fall while nobody looks. */
export const moodValidator = v.object({
  level: v.number(),
  at: v.number(),
  grudges: v.array(grudgeValidator),
  relievedAt: v.optional(v.number()),
  silent: v.optional(v.boolean()),
  /** An apology that waits for an answer. */
  sorry: v.optional(sorryValidator),
})

/** The last thing that happened, so that both browsers can act it out. */
export const sceneValidator = v.union(
  v.object({
    id: v.string(),
    by: v.id('users'),
    at: v.number(),
    kind: v.union(
      v.literal('sulk'),
      v.literal('slam'),
      v.literal('silent'),
      v.literal('sofa'),
      v.literal('sorry'),
      v.literal('forgiven'),
      v.literal('refused'),
      v.literal('arms'),
      /** Told the pet off. */
      v.literal('scold'),
    ),
  }),
  v.object({
    id: v.string(),
    by: v.id('users'),
    at: v.number(),
    kind: v.literal('pillow'),
    from: pointValidator,
    to: pointValidator,
  }),
  v.object({
    id: v.string(),
    by: v.id('users'),
    at: v.number(),
    kind: v.literal('hug'),
    stands: v.record(v.id('users'), standValidator),
  }),
  v.object({
    id: v.string(),
    by: v.id('users'),
    at: v.number(),
    kind: v.literal('gift'),
    gift: giftValidator,
  }),
  v.object({
    id: v.string(),
    by: v.id('users'),
    at: v.number(),
    kind: v.literal('show'),
    grudge: grudgeValidator,
  }),
)

/** What a flat stores for arguments. Every field must be optional. */
export const home = v.object({
  moods: v.optional(v.record(v.id('users'), moodValidator)),
  /** What they feel about the pet. See petAnger.ts. */
  petMoods: v.optional(petMoodsValidator),
  scene: v.optional(sceneValidator),
  /** Who opened their arms last. */
  arms: v.optional(v.object({ by: v.id('users'), at: v.number() })),
  /** Where the thrown pillow lies. */
  pillow: v.optional(pointValidator),
  /** Bought by a player and not given yet. */
  gifts: v.optional(v.record(v.id('users'), giftValidator)),
  /** Flowers that were given stand in a vase from then on. */
  vaseAt: v.optional(v.number()),
})

/** What a player takes along to their next flat for arguments. */
export const keeps = v.object({})

export type Grudge = typeof grudgeValidator.type
export type Mood = typeof moodValidator.type
export type Scene = typeof sceneValidator.type
type Point = { x: number; z: number }

export const CALM: Mood = { level: 0, at: 0, grudges: [] }

/** How angry someone is now, from 0 to 100. */
export function angerNow(
  { level, at }: Pick<Mood, 'level' | 'at'>,
  now: number,
): number {
  const minutes = Math.max(0, now - at) / MINUTE
  return Math.max(0, level - minutes * COOLS_PER_MINUTE)
}

/** Nobody stays silent once they are no longer angry. */
export const isSilent = (
  mood: Pick<Mood, 'level' | 'at' | 'silent'>,
  now: number,
) => Boolean(mood.silent) && angerNow(mood, now) > 0

/**
 * Open arms count for as long as they are seen: whoever walks off takes it back.
 * `offer` is only for the moment until the pose has arrived.
 */
export const armsOpen = (
  offer: { at: number } | undefined,
  pose: string | undefined,
  now: number,
) =>
  pose === 'arms' ||
  (offer !== undefined && now - offer.at < PARTNER_SEES_POSE_AFTER_MS)

const bounded = (level: number) => Math.min(MAX_ANGER, Math.max(0, level))

export const withGrudge = (mood: Mood, grudge: Grudge): Mood => ({
  ...mood,
  level: bounded(angerNow(mood, grudge.at) + GRUDGES[grudge.kind]),
  at: grudge.at,
  // Staying quiet was about something they got over since.
  silent: isSilent(mood, grudge.at) || undefined,
  grudges: [...mood.grudges, grudge].slice(-MAX_GRUDGES),
})

/** Whether acting out helps again, or was done a moment ago. */
export const canRelieve = ({ relievedAt }: Mood, now: number) =>
  relievedAt === undefined || now - relievedAt >= RELIEF_EVERY_MS

/** Takes something off. At 0 everything is forgiven, and so forgotten. */
export function eased(mood: Mood, by: number, now: number): Mood {
  const level = bounded(angerNow(mood, now) - by)
  return level > 0 ? { ...mood, level, at: now } : { ...CALM, at: now }
}

/** Letting it out helps a little, but never all the way: that takes two. */
export function relieved(mood: Mood, now: number): Mood {
  if (!canRelieve(mood, now)) return mood
  const level = angerNow(mood, now)
  return {
    ...mood,
    level: Math.min(level, Math.max(1, level - RELIEF_POINTS)),
    at: now,
    relievedAt: now,
  }
}

/** Where two people stand to hug: the one who offered stays where they are. */
export function hugStands(offers: Point, comes: Point) {
  const x = comes.x - offers.x
  const z = comes.z - offers.z
  const far = Math.hypot(x, z)
  // On the very same spot, any direction will do.
  const way = far > 0.01 ? { x: x / far, z: z / far } : { x: 1, z: 0 }
  return {
    offers: { ...offers, turn: Math.atan2(way.x, way.z) },
    comes: {
      x: offers.x + way.x * HUG_GAP_M - way.z * HUG_SIDE,
      z: offers.z + way.z * HUG_GAP_M + way.x * HUG_SIDE,
      turn: Math.atan2(-way.x, -way.z),
    },
  }
}

/** What someone did, in a few words, for the one it happened to or for them. */
export function grudgeTitle(
  { kind, itemId }: Pick<Grudge, 'kind' | 'itemId'>,
  species: string,
  teller: 'victim' | 'culprit' = 'victim',
): string {
  const item = itemId ? findItem(itemId) : undefined
  const what = item ? `the ${itemName(item, species)}` : 'something'
  const yours = teller === 'culprit'
  const start = (verb: string) =>
    yours ? `You ${verb}` : verb[0].toUpperCase() + verb.slice(1)
  switch (kind) {
    case 'food':
      return `${start('served')} ${what}. It went in the bin.`
    case 'toy':
      return `${start('bought')} ${what}. The box won.`
    case 'spent':
      return `${start('spent')} €${item?.price ?? 0} on ${what}.`
    case 'woke':
      return `${start('woke')} ${yours ? 'them' : 'you'} up.`
    case 'slam':
      return `${start('slammed')} the door.`
    case 'pillow':
      return `${start('threw')} a pillow.`
    case 'lost':
      return `${start('let')} go of the lead.`
    case 'kicked':
      return `${start('kicked')} ${yours ? 'their' : 'your'} piece off the board, just before it was home.`
    case 'nothing':
      return yours ? 'You know what you did.' : 'You know what they did.'
  }
}
