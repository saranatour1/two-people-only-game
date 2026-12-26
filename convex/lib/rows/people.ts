import { v } from 'convex/values'
import { crumbsValidator } from '../cookies.ts'

const user = { userId: v.id('users') }
const colour = v.optional(v.string())

export const people = {
  friendship: {
    ...user,
    name: v.string(),
    likes: v.number(),
    greetedAt: v.optional(v.number()),
    helpedAt: v.optional(v.number()),
    hasGift: v.optional(v.boolean()),
    furiousAt: v.optional(v.number()),
  },
  favourInTown: {
    ...user,
    name: v.string(),
    isAccepted: v.boolean(),
    askedAt: v.optional(v.number()),
  },
  townspersonStyle: {
    name: v.string(),
    newName: v.string(),
    person: v.optional(v.string()),
    outfit: v.optional(v.string()),
    skin: colour,
    eyes: colour,
    hair: colour,
    hairstyle: v.optional(v.nullable(v.string())),
    top: colour,
    bottom: colour,
    shoes: colour,
    glasses: v.optional(v.string()),
    height: v.optional(v.number()),
    width: v.optional(v.number()),
  },
  foundEgg: { name: v.string() },
  bottleFromTownsperson: { name: v.string(), round: v.number() },
  grandma: {
    petLeftAt: v.optional(v.number()),
    spoiledAt: v.optional(v.number()),
    fetchedAt: v.optional(v.number()),
    rangAt: v.optional(v.number()),
  },
  grandmasCookies: {
    goneAt: v.number(),
    isBroken: v.boolean(),
    place: v.optional(crumbsValidator.fields.place),
    x: v.optional(v.number()),
    z: v.optional(v.number()),
  },
  news: { text: v.string(), happenedAt: v.number() },
}
