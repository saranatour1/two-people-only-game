import type { bath as rows } from '../rows/bath.ts'
import type { Bath } from '../bath.ts'
import { byUser, definePart, ofUsers } from './part.ts'

export const bath = definePart<Bath, typeof rows>({
  forgets: ['since'],
  toRows: ({ now, panic, hands, bumped = [], scratch, ...coat }) => ({
    wash: now && {
      userId: now.by,
      endsAt: now.until,
      wet: now.wet,
      foam: now.foam,
      fear: now.fear.level,
      measuredAt: now.fear.at,
      isSoaped: now.soaped,
      isOut: now.out,
      escapes: now.escapes,
    },
    panic: panic && { happenedAt: panic.at, seed: panic.seed },
    hand: ofUsers(hands, ({ tool, place, at }) => ({
      tool,
      bodyPart: place,
      happenedAt: at,
    })),
    bump: bumped.map((userId) => ({ userId })),
    scratch: scratch && { userId: scratch.who, happenedAt: scratch.at },
    coat: {
      waterFear: coat.minds,
      cleanAt: coat.cleanAt,
      wet: coat.damp?.level,
      measuredAt: coat.damp?.at,
    },
  }),
  fromRows: ({
    wash: [now],
    panic: [panic],
    hand,
    bump,
    scratch: [scratch],
    coat: [coat],
  }) => ({
    now: now && {
      by: now.userId,
      until: now.endsAt,
      wet: now.wet,
      foam: now.foam,
      fear: { level: now.fear, at: now.measuredAt },
      soaped: now.isSoaped,
      out: now.isOut,
      escapes: now.escapes,
    },
    panic: panic && { at: panic.happenedAt, seed: panic.seed },
    hands: byUser(hand, ({ tool, bodyPart, happenedAt }) => ({
      tool,
      place: bodyPart,
      at: happenedAt,
    })),
    bumped: bump.map(({ userId }) => userId),
    scratch: scratch && { who: scratch.userId, at: scratch.happenedAt },
    minds: coat?.waterFear,
    cleanAt: coat?.cleanAt,
    damp:
      coat?.wet === undefined
        ? undefined
        : { level: coat.wet, at: coat.measuredAt ?? 0 },
  }),
})
