import { v } from 'convex/values'
import { waitingIn } from '../post.ts'
import type { Post } from '../post.ts'
import { inOrder } from './lists.ts'
import { definePart } from './part.ts'

export const post = definePart<Post>()({
  kinds: {
    missedParcel: {
      text: v.optional(v.string()),
      happenedAt: v.optional(v.number()),
    },
    thingAtPostOffice: { itemId: v.string(), position: v.number() },
  },
  toRows: ({ waiting, missedAt }) => ({
    missedParcel: { text: waiting?.says, happenedAt: missedAt },
    thingAtPostOffice: waitingIn({ waiting }).map((itemId, position) => ({
      itemId,
      position,
    })),
  }),
  fromRows: ({ missedParcel: [parcel], thingAtPostOffice }) => {
    const [first, ...more] = inOrder(thingAtPostOffice).map(
      ({ itemId }) => itemId,
    )
    return {
      waiting:
        parcel?.text === undefined
          ? undefined
          : { itemId: first, more, says: parcel.text },
      missedAt: parcel?.happenedAt,
    }
  },
})
