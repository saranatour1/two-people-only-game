import type { air as rows } from '../rows/air.ts'
import type { Air } from '../air.ts'
import { definePart } from './part.ts'

export const air = definePart<Air, typeof rows>({
  toRows: ({
    window,
    opened,
    dial,
    turnedBy,
    measured,
    aside,
    moved,
    said,
  }) => ({
    now: {
      window,
      openedAt: opened?.at,
      freshWhenOpened: opened?.fresh,
      heating: dial,
      heatedByUserId: turnedBy,
      degrees: measured?.degrees,
      fresh: measured?.fresh,
      measuredAt: measured?.at,
    },
    armchair: {
      isAside: aside,
      movedByUserId: moved?.by,
      movedAt: moved?.at,
    },
    news: said && {
      userId: said.by,
      text: said.text,
      happenedAt: said.at,
    },
  }),
  fromRows: ({ now: [now], armchair: [chair], news: [news] }) => ({
    window: now?.window,
    opened:
      now?.openedAt === undefined
        ? undefined
        : { at: now.openedAt, fresh: now.freshWhenOpened ?? 0 },
    dial: now?.heating,
    turnedBy: now?.heatedByUserId,
    measured:
      now?.measuredAt === undefined
        ? undefined
        : {
            at: now.measuredAt,
            degrees: now.degrees ?? 0,
            fresh: now.fresh ?? 0,
          },
    aside: chair?.isAside,
    moved:
      chair?.movedByUserId === undefined
        ? undefined
        : { at: chair.movedAt ?? 0, by: chair.movedByUserId },
    said: news && { text: news.text, at: news.happenedAt, by: news.userId },
  }),
})
