import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { causeValidator } from '../death.ts'
import type { home } from '../death.ts'
import { definePart, ofUsers } from './part.ts'
import { forEachUser, withoutEmpty } from './users.ts'

const user = { userId: v.id('users') }

export const death = definePart<Infer<typeof home>>()({
  kinds: {
    latest: {
      ...user,
      code: v.string(),
      cause: causeValidator,
      hasSurvived: v.boolean(),
      savedByUserId: v.optional(v.id('users')),
      patientUserIds: v.array(v.id('users')),
      seenByUserIds: v.array(v.id('users')),
      happenedAt: v.number(),
      endsAt: v.number(),
      isPetAway: v.boolean(),
      money: v.optional(v.number()),
    },
    emergency: {
      ...user,
      code: v.string(),
      cause: causeValidator,
      happenedAt: v.number(),
      collapsesAt: v.number(),
      endsAt: v.number(),
      helpedByUserId: v.optional(v.id('users')),
      helpArrivesAt: v.optional(v.number()),
    },
    warning: {
      ...user,
      cause: v.union(
        v.literal('salad'),
        v.literal('train'),
        v.literal('scratch'),
        v.literal('sleepless'),
      ),
      happenedAt: v.number(),
      count: v.optional(v.number()),
    },
    medicalRecord: {
      ...user,
      deathCount: v.optional(v.number()),
      nursedAt: v.optional(v.number()),
    },
    hospitalBill: { happenedAt: v.number() },
    potatoSalad: { nextAt: v.number() },
    railwayCoin: { nextAt: v.number() },
  },
  toRows: ({ last, players, billedAt, saladAt, coinAt }) => {
    const everyone = ofUsers(players, (player) => player)
    return {
      latest: last && {
        userId: last.by,
        code: last.id,
        cause: last.cause,
        hasSurvived: last.savedBy !== undefined,
        savedByUserId: last.savedBy ?? undefined,
        patientUserIds: last.who,
        seenByUserIds: last.seen,
        happenedAt: last.at,
        endsAt: last.until,
        isPetAway: last.petAway,
        money: last.bill,
      },
      emergency: everyone.flatMap(({ userId, sinking }) =>
        sinking
          ? {
              userId,
              code: sinking.id,
              cause: sinking.cause,
              happenedAt: sinking.at,
              collapsesAt: sinking.downAt,
              endsAt: sinking.until,
              helpedByUserId: sinking.help?.by,
              helpArrivesAt: sinking.help?.at,
            }
          : [],
      ),
      warning: everyone.flatMap(({ userId, warned }) => [
        ...(['salad', 'train', 'scratch'] as const).flatMap((cause) => {
          const happenedAt = warned?.[cause]
          return happenedAt === undefined ? [] : { userId, cause, happenedAt }
        }),
        ...(warned?.sleepless
          ? [
              {
                userId,
                cause: 'sleepless' as const,
                happenedAt: warned.sleepless.at,
                count: warned.sleepless.stage,
              },
            ]
          : []),
      ]),
      medicalRecord: withoutEmpty(
        everyone.map(({ userId, deaths, nursedAt }) => ({
          userId,
          deathCount: deaths,
          nursedAt,
        })),
      ),
      hospitalBill:
        billedAt === undefined ? undefined : { happenedAt: billedAt },
      potatoSalad: saladAt === undefined ? undefined : { nextAt: saladAt },
      railwayCoin: coinAt === undefined ? undefined : { nextAt: coinAt },
    }
  },
  fromRows: ({
    latest: [last],
    emergency,
    warning: deathWarning,
    medicalRecord,
    hospitalBill: [bill],
    potatoSalad: [salad],
    railwayCoin: [coin],
  }) => ({
    last: last && {
      id: last.code,
      cause: last.cause,
      by: last.userId,
      savedBy: last.hasSurvived ? (last.savedByUserId ?? null) : undefined,
      who: last.patientUserIds,
      seen: last.seenByUserIds,
      at: last.happenedAt,
      until: last.endsAt,
      petAway: last.isPetAway,
      bill: last.money,
    },
    players: forEachUser(
      [emergency, deathWarning, medicalRecord],
      (isTheirs) => {
        const sinking = emergency.find(isTheirs)
        const record = medicalRecord.find(isTheirs)
        const warnings = deathWarning.filter(isTheirs)
        const warnedOf = (cause: (typeof warnings)[number]['cause']) =>
          warnings.find((warning) => warning.cause === cause)
        const sleepless = warnedOf('sleepless')
        return {
          warned:
            warnings.length === 0
              ? undefined
              : {
                  salad: warnedOf('salad')?.happenedAt,
                  train: warnedOf('train')?.happenedAt,
                  scratch: warnedOf('scratch')?.happenedAt,
                  sleepless: sleepless && {
                    stage: sleepless.count ?? 0,
                    at: sleepless.happenedAt,
                  },
                },
          sinking: sinking && {
            id: sinking.code,
            cause: sinking.cause,
            at: sinking.happenedAt,
            downAt: sinking.collapsesAt,
            until: sinking.endsAt,
            help:
              sinking.helpedByUserId === undefined
                ? undefined
                : {
                    by: sinking.helpedByUserId,
                    at: sinking.helpArrivesAt ?? 0,
                  },
          },
          nursedAt: record?.nursedAt,
          deaths: record?.deathCount,
        }
      },
    ),
    billedAt: bill?.happenedAt,
    saladAt: salad?.nextAt,
    coinAt: coin?.nextAt,
  }),
})
