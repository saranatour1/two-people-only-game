import { v } from 'convex/values'
import type { Infer, ObjectType } from 'convex/values'
import { troubleValidator } from '../trouble.ts'
import type { Trouble, home } from '../trouble.ts'
import { definePart } from './part.ts'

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
type TroubleRow = ObjectType<typeof troubleRow>

function rowOf(now: Trouble): TroubleRow {
  const begun = { code: now.id, name: now.kind, endsAt: now.endsAt }
  switch (now.kind) {
    case 'wallet':
      return {
        ...begun,
        place: now.place,
        owner: now.owner,
        money: now.cash,
        textNumber: now.detail,
        isFound: now.found,
      }
    case 'leak':
      return { ...begun, isWaterOn: now.open, puddles: now.puddles }
    case 'parcel':
      return { ...begun, owner: now.owner }
    case 'complaint':
      return now.about === 'music'
        ? { ...begun, isAboutMusic: true }
        : { ...begun, textNumber: now.about }
    case 'scam':
      return { ...begun, money: now.asks }
  }
}

function troubleFrom({ code, name, endsAt, ...row }: TroubleRow): Trouble {
  const { place = '', owner = '', money = 0, textNumber = 0 } = row
  const begun = { id: code, endsAt }
  switch (name) {
    case 'wallet':
      return {
        ...begun,
        kind: name,
        place,
        owner,
        cash: money,
        detail: textNumber,
        found: row.isFound ?? false,
      }
    case 'leak':
      return {
        ...begun,
        kind: name,
        open: row.isWaterOn ?? false,
        puddles: row.puddles ?? [],
      }
    case 'parcel':
      return { ...begun, kind: name, owner }
    case 'complaint':
      return {
        ...begun,
        kind: name,
        about: row.isAboutMusic ? 'music' : textNumber,
      }
    case 'scam':
      return { ...begun, kind: name, asks: money }
  }
}

export const trouble = definePart<Infer<typeof home>>()({
  kinds: {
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
  },
  forgets: ['startedAt'],
  toRows: ({ now, last, bike, lock, said }) => ({
    now: now && rowOf(now),
    latest: last === undefined ? undefined : { name: last },
    stolenBike: bike && {
      code: bike.id,
      route: bike.route,
      cluesFound: bike.known,
      isBack: bike.back,
      ...bike.at,
    },
    bikeLock: lock === undefined ? undefined : { count: lock },
    news: said && { text: said.text, happenedAt: said.at },
  }),
  fromRows: ({
    now: [now],
    latest: [last],
    stolenBike: [bike],
    bikeLock: [lock],
    news: [news],
  }) => ({
    now: now && troubleFrom(now),
    last: last?.name,
    bike: bike && {
      id: bike.code,
      route: bike.route,
      known: bike.cluesFound,
      back: bike.isBack,
      at:
        bike.x === undefined || bike.z === undefined || bike.turn === undefined
          ? undefined
          : { x: bike.x, z: bike.z, turn: bike.turn },
    },
    lock: lock?.count,
    said: news && { text: news.text, at: news.happenedAt },
  }),
})
