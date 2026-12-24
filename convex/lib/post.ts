import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { findItem, needLevel } from './catalog.ts'
import type { Need } from './catalog.ts'
import { wishOf } from './favourite.ts'
import type { Favourite } from './favourite.ts'

/**
 * Parcels that the courier did not deliver. They wait at the post office, and
 * never get lost. Shared by the server and the client.
 */

const MINUTE = 60_000

/** The middle of the counter in town, `turn` towards the customers. */
export const POST_OFFICE = { x: 40.84, z: 7.08, turn: -1.342 }
/** How close to the counter you have to be. Browsers report late. */
export const POST_COUNTER_REACH_M = 7

/** What a flat stores for this. Every field must be optional. */
export const home = v.object({
  /** One at a time: while it waits, everything else gets delivered. */
  waiting: v.optional(
    v.object({
      itemId: v.string(),
      /** What else is in the same box. */
      more: v.optional(v.array(v.string())),
      says: v.string(),
    }),
  ),
  missedAt: v.optional(v.number()),
})
export type Post = Infer<typeof home>

/** Everything that waits, by id. */
export const waitingIn = ({ waiting }: Post): Array<string> =>
  waiting ? [waiting.itemId, ...(waiting.more ?? [])] : []

/** How often the courier cannot be bothered, when it would do no harm. */
export const CHANCE_PARCEL_IS_MISSED = 0.25
/** After a missed parcel, all of them arrive for this long. */
export const NO_MISSED_PARCELS_FOR_MS = 25 * MINUTE
/** A pet with less food in it than this does not have to wait for more. */
export const PET_CAN_WAIT_FROM_FOOD = 60

type Home = {
  post?: Post
  favourite?: Favourite
  needs: { food: Need }
}

/**
 * Whether a box ends up at the post office. Never on the first evening, and
 * never with something in it that the pet needs or wishes for.
 */
export function isMissed(
  { post = {}, favourite, needs }: Home,
  itemIds: ReadonlyArray<string>,
  now: number,
  random: () => number,
): boolean {
  if (!favourite?.last || post.waiting) return false
  if (now - (post.missedAt ?? 0) < NO_MISSED_PARCELS_FOR_MS) return false
  const wish = wishOf(favourite)?.kind
  const canWait = (itemId: string) => {
    const kind = findItem(itemId)?.kind
    if (kind === 'food')
      return (
        wish !== 'food' &&
        needLevel('food', needs.food, now) >= PET_CAN_WAIT_FROM_FOOD
      )
    return kind === 'toy' && wish !== 'play'
  }
  return itemIds.every(canWait) && random() < CHANCE_PARCEL_IS_MISSED
}

/** What the courier says when somebody was at home all along. */
const YOU_WERE_IN = [
  'Whoops! Nobody opened. I knocked very quietly.',
  'Whoops! The light was on and I heard voices, so I thought nobody was in.',
  'Whoops! There were stairs.',
]
const YOU_WERE_OUT = [
  'Whoops! You were out. I waited for almost a second.',
  'Whoops! Nobody was in. Your pet looked at me and did not open.',
]
export function excuse(someoneWasIn: boolean, random: () => number) {
  const all = someoneWasIn ? YOU_WERE_IN : YOU_WERE_OUT
  return all[Math.floor(random() * all.length)]
}

/** Across the counter, while they hand it over. */
export const CLERK_SAYS = [
  'Sign here. And here. Is that your real signature?',
  'It has been here for a while. We have grown fond of it.',
  'Not at home, were you? That is what they all say.',
]
