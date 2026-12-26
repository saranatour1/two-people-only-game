import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { crumbsValidator } from '../cookies.ts'
import type { home } from '../people.ts'
import { byEachUser } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

type People = Infer<typeof home>
type Style = NonNullable<People['changed']>[string]

const user = { userId: v.id('users') }
const colour = v.optional(v.string())

const lookRow = (look: NonNullable<Style['look']>) => ({
  person: look.person,
  outfit: look.outfit,
  skin: look.skin ?? undefined,
  eyes: look.eyes ?? undefined,
  hair: look.hair ?? undefined,
  hairstyle: 'hairstyle' in look ? look.hairstyle : undefined,
  top: look.top ?? undefined,
  bottom: look.bottom ?? undefined,
  shoes: look.shoes ?? undefined,
  glasses: look.glasses ?? undefined,
  height: look.height,
  width: look.width,
})

export const people = definePart<People>()({
  kinds: {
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
  },
  forgets: ['gender'],
  toRows: ({
    known,
    favours,
    asks,
    changed = {},
    eggs = [],
    empties = {},
    cookies,
    news,
    ...times
  }) => ({
    friendship: ofUsers(known, (folk) => ({ folk })).flatMap(
      ({ userId, folk }) =>
        Object.entries(folk).map(([name, { gifted, ...friend }]) => ({
          userId,
          name,
          ...friend,
          hasGift: gifted,
        })),
    ),
    favourInTown: [
      ...ofUsers(favours, (name) => ({ name, isAccepted: true })),
      ...ofUsers(asks, ({ errand, at }) => ({
        name: errand,
        isAccepted: false,
        askedAt: at,
      })),
    ],
    townspersonStyle: Object.entries(changed).map(
      ([name, { name: newName, look }]) => ({
        name,
        newName,
        ...(look && lookRow(look)),
      }),
    ),
    foundEgg: eggs.map((name) => ({ name })),
    bottleFromTownsperson: Object.entries(empties).map(([name, round]) => ({
      name,
      round,
    })),
    grandma: {
      petLeftAt: times.leftAt,
      spoiledAt: times.spoiledAt,
      fetchedAt: times.fetchedAt,
      rangAt: times.rangAt,
    },
    grandmasCookies: cookies && {
      goneAt: cookies.goneAt,
      isBroken: cookies.broken !== undefined,
      ...cookies.broken,
    },
    news: news && { text: news.text, happenedAt: news.at },
  }),
  fromRows: ({
    friendship,
    favourInTown,
    townspersonStyle,
    foundEgg,
    bottleFromTownsperson,
    grandma: [grandma],
    grandmasCookies: [cookies],
    news: [news],
  }) => ({
    known: byEachUser(friendship, (id) =>
      Object.fromEntries(
        friendship
          .filter(({ userId }) => userId === id)
          .map(({ name, likes, greetedAt, helpedAt, hasGift, furiousAt }) => [
            name,
            { likes, greetedAt, helpedAt, gifted: hasGift, furiousAt },
          ]),
      ),
    ),
    favours: byUser(
      favourInTown.filter(({ isAccepted }) => isAccepted),
      ({ name }) => name,
    ),
    asks: byUser(
      favourInTown.filter(({ isAccepted }) => !isAccepted),
      ({ name, askedAt = 0 }) => ({ errand: name, at: askedAt }),
    ),
    changed: Object.fromEntries(
      townspersonStyle.map(({ name, newName, person, outfit, ...look }) => [
        name,
        {
          name: newName,
          look:
            person === undefined || outfit === undefined
              ? undefined
              : {
                  person,
                  outfit,
                  skin: look.skin ?? null,
                  eyes: look.eyes ?? null,
                  hair: look.hair ?? null,
                  hairstyle: look.hairstyle,
                  top: look.top ?? null,
                  bottom: look.bottom ?? null,
                  shoes: look.shoes ?? null,
                  glasses: look.glasses ?? null,
                  height: look.height ?? 0,
                  width: look.width ?? 0,
                },
        },
      ]),
    ),
    eggs: foundEgg.map(({ name }) => name),
    empties: Object.fromEntries(
      bottleFromTownsperson.map(({ name, round }) => [name, round]),
    ),
    leftAt: grandma?.petLeftAt,
    spoiledAt: grandma?.spoiledAt,
    fetchedAt: grandma?.fetchedAt,
    rangAt: grandma?.rangAt,
    cookies: cookies && {
      goneAt: cookies.goneAt,
      broken: !cookies.isBroken
        ? undefined
        : cookies.place === undefined
          ? null
          : { place: cookies.place, x: cookies.x ?? 0, z: cookies.z ?? 0 },
    },
    news: news && { text: news.text, at: news.happenedAt },
  }),
})
