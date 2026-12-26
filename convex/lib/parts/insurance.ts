import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { shotValidator } from '../insurance.ts'
import type { home } from '../insurance.ts'
import { definePart, ofUsers } from './part.ts'
import { forEachUser, withoutEmpty } from './users.ts'

const user = { userId: v.id('users') }

export const insurance = definePart<Infer<typeof home>>()({
  kinds: {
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
  },
  toRows: ({ players }) => {
    const everyone = ofUsers(players, (player) => player)
    return {
      card: everyone.flatMap(({ userId, card }) =>
        card
          ? {
              userId,
              endsAt: card.until,
              photo: card.shot,
              photographerName: card.by,
              isChecked: card.checked,
            }
          : [],
      ),
      renewal: withoutEmpty(
        everyone.map(({ userId, readAt, sent }) => ({
          userId,
          letterReadAt: readAt,
          photo: sent?.shot,
          photographerName: sent?.by,
          sentAt: sent?.at,
        })),
      ),
      photoChoice: everyone.flatMap(({ userId, burst }) =>
        burst
          ? { userId, photos: burst.shots, photographerUserId: burst.by }
          : [],
      ),
      doctorVisit: withoutEmpty(
        everyone.map(({ userId, bill, treatedAt }) => ({
          userId,
          treatedAt,
          money: bill?.amount,
          billedAt: bill?.at,
        })),
      ),
    }
  },
  fromRows: ({
    card: insuranceCard,
    renewal: insuranceRenewal,
    photoChoice,
    doctorVisit,
  }) => ({
    players: forEachUser(
      [insuranceCard, insuranceRenewal, photoChoice, doctorVisit],
      (isTheirs) => {
        const card = insuranceCard.find(isTheirs)
        const renewal = insuranceRenewal.find(isTheirs)
        const choice = photoChoice.find(isTheirs)
        const visit = doctorVisit.find(isTheirs)
        return {
          card: card && {
            until: card.endsAt,
            shot: card.photo,
            by: card.photographerName,
            checked: card.isChecked,
          },
          readAt: renewal?.letterReadAt,
          sent:
            renewal?.photo === undefined
              ? undefined
              : {
                  shot: renewal.photo,
                  by: renewal.photographerName,
                  at: renewal.sentAt ?? 0,
                },
          bill:
            visit?.money === undefined
              ? undefined
              : { amount: visit.money, at: visit.billedAt ?? 0 },
          treatedAt: visit?.treatedAt,
          burst: choice && {
            by: choice.photographerUserId,
            shots: choice.photos,
          },
        }
      },
    ),
  }),
})
