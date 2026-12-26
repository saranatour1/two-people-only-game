import { v } from 'convex/values'
import { parkingValidator } from '../driving.ts'

export const rental = {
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
}
