import { v } from 'convex/values'
import { troubleValidator } from '../trouble.ts'

const [wallet, leak, parcel, complaint, scam] = troubleValidator.members

const troubleRow = {
  code: v.string(),
  name: v.union(
    wallet.fields.kind,
    leak.fields.kind,
    parcel.fields.kind,
    complaint.fields.kind,
    scam.fields.kind,
  ),
  endsAt: v.number(),
  place: v.optional(v.string()),
  owner: v.optional(v.string()),
  money: v.optional(v.number()),
  textNumber: v.optional(v.number()),
  isFound: v.optional(v.boolean()),
  isWaterOn: v.optional(v.boolean()),
  puddles: v.optional(v.array(v.number())),
  isAboutMusic: v.optional(v.boolean()),
}

export const trouble = {
  now: troubleRow,
  latest: { name: v.string() },
  stolenBike: {
    code: v.string(),
    route: v.array(v.string()),
    cluesFound: v.number(),
    isBack: v.boolean(),
    x: v.optional(v.number()),
    z: v.optional(v.number()),
    turn: v.optional(v.number()),
  },
  bikeLock: { count: v.number() },
  news: { text: v.string(), happenedAt: v.number() },
}
