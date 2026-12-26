import { v } from 'convex/values'
import { shotValidator } from '../insurance.ts'

const user = { userId: v.id('users') }

export const insurance = {
  card: {
    ...user,
    endsAt: v.number(),
    photo: v.optional(shotValidator),
    photographerName: v.optional(v.string()),
    isChecked: v.optional(v.boolean()),
  },
  renewal: {
    ...user,
    letterReadAt: v.optional(v.number()),
    photo: v.optional(shotValidator),
    photographerName: v.optional(v.string()),
    sentAt: v.optional(v.number()),
  },
  photoChoice: {
    ...user,
    photos: v.array(shotValidator),
    photographerUserId: v.id('users'),
  },
  doctorVisit: {
    ...user,
    treatedAt: v.optional(v.number()),
    money: v.optional(v.number()),
    billedAt: v.optional(v.number()),
  },
}
