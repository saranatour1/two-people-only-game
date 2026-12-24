import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { findItem, needLevel } from './catalog.ts'
import type { Need } from './catalog.ts'
import { wishOf } from './favourite.ts'
import type { Favourite } from './favourite.ts'

const MINUTE = 60_000

export const POST_OFFICE = { x: 40.84, z: 7.08, turn: -1.342 }
export const POST_COUNTER_REACH_M = 7

export const home = v.object({
  waiting: v.optional(
    v.object({
      itemId: v.string(),
      more: v.optional(v.array(v.string())),
      says: v.string(),
    }),
  ),
  missedAt: v.optional(v.number()),
})
export type Post = Infer<typeof home>

export const waitingIn = ({ waiting }: Post): Array<string> =>
  waiting ? [waiting.itemId, ...(waiting.more ?? [])] : []

export const CHANCE_PARCEL_IS_MISSED = 0.25
export const NO_MISSED_PARCELS_FOR_MS = 25 * MINUTE
export const PET_CAN_WAIT_FROM_FOOD = 60

type Home = {
  post?: Post
  favourite?: Favourite
  needs: { food: Need }
}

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

export const CLERK_SAYS = [
  'Sign here. And here. Is that your real signature?',
  'It has been here for a while. We have grown fond of it.',
  'Not at home, were you? That is what they all say.',
]
