import { v } from 'convex/values'
import { parkingValidator } from '../driving.ts'
import type { State } from '../rental.ts'
import { byUser, definePart, ofUsers } from './part.ts'

export const rental = definePart<State>()({
  kinds: {
    rentalBikeOutside: {
      itemId: v.string(),
      ...parkingValidator.fields,
      happenedAt: v.number(),
    },
    rentalRide: {
      userId: v.id('users'),
      itemId: v.string(),
      startedAt: v.number(),
    },
  },
  toRows: ({ parked, rides }) => ({
    rentalBikeOutside: Object.entries(parked).map(
      ([itemId, { at, ...spot }]) => ({ itemId, ...spot, happenedAt: at }),
    ),
    rentalRide: ofUsers(rides, ({ id, since }) => ({
      itemId: id,
      startedAt: since,
    })),
  }),
  fromRows: ({ rentalBikeOutside, rentalRide }) => ({
    parked: Object.fromEntries(
      rentalBikeOutside.map(({ itemId, x, z, turn, happenedAt }) => [
        itemId,
        { x, z, turn, at: happenedAt },
      ]),
    ),
    rides: byUser(rentalRide, ({ itemId, startedAt }) => ({
      id: itemId,
      since: startedAt,
    })),
  }),
})
