import type { people as rows } from '../rows/people.ts'
import type { Infer } from 'convex/values'
import type { home } from '../people.ts'
import { byEachUser } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

type People = Infer<typeof home>
type Style = NonNullable<People['changed']>[string]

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

export const people = definePart<People, typeof rows>({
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
