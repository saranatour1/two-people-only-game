import { v } from 'convex/values'
import { tackleIdValidator, verdictValidator } from '../fishing.ts'
import type { Fishing } from '../fishing.ts'
import { inOrder } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

const user = { userId: v.id('users') }

export const fishing = definePart<Fishing>()({
  kinds: {
    page: {
      ...user,
      name: v.string(),
      count: v.number(),
      lengthCm: v.number(),
      petVerdict: v.optional(verdictValidator),
    },
    inBucket: {
      name: v.string(),
      lengthCm: v.number(),
      position: v.number(),
    },
    tackle: { name: tackleIdValidator },
    taskDone: { name: v.string() },
    licence: user,
    warning: user,
    angler: {
      ...user,
      lastCastAt: v.optional(v.number()),
      wardenRound: v.optional(v.number()),
    },
  },
  toRows: ({
    book = {},
    bucket = [],
    tackle = [],
    tasks = [],
    licences = [],
    warned = [],
    met,
    last,
  }) => ({
    page: Object.entries(book).map(([name, page]) => ({
      userId: page.by,
      name,
      count: page.count,
      lengthCm: page.cm,
      petVerdict: page.pet,
    })),
    inBucket: bucket.map(({ kind, cm }, position) => ({
      name: kind,
      lengthCm: cm,
      position,
    })),
    tackle: tackle.map((name) => ({ name })),
    taskDone: tasks.map((name) => ({ name })),
    licence: licences.map((userId) => ({ userId })),
    warning: warned.map((userId) => ({ userId })),
    angler: ofUsers({ ...met, ...last }, () => ({})).map(({ userId }) => ({
      userId,
      lastCastAt: last?.[userId],
      wardenRound: met?.[userId],
    })),
  }),
  fromRows: ({
    page: fishBookPage,
    inBucket: fishInBucket,
    tackle: fishingTackle,
    taskDone: fishingTaskDone,
    licence: fishingLicence,
    warning: fishingWarning,
    angler,
  }) => ({
    book: Object.fromEntries(
      fishBookPage.map(({ name, count, lengthCm, userId, petVerdict }) => [
        name,
        { count, cm: lengthCm, by: userId, pet: petVerdict },
      ]),
    ),
    bucket: inOrder(fishInBucket).map(({ name, lengthCm }) => ({
      kind: name,
      cm: lengthCm,
    })),
    tackle: fishingTackle.map(({ name }) => name),
    tasks: fishingTaskDone.map(({ name }) => name),
    licences: fishingLicence.map(({ userId }) => userId),
    warned: fishingWarning.map(({ userId }) => userId),
    met: byUser(
      angler.flatMap(({ userId, wardenRound }) =>
        wardenRound === undefined ? [] : { userId, wardenRound },
      ),
      ({ wardenRound }) => wardenRound,
    ),
    last: byUser(
      angler.flatMap(({ userId, lastCastAt }) =>
        lastCastAt === undefined ? [] : { userId, lastCastAt },
      ),
      ({ lastCastAt }) => lastCastAt,
    ),
  }),
})
