import { GAME_DAY, GAME_HOUR, hourAt } from './clock.ts'

/**
 * When the places in town are open, in the hours and days of the game. On
 * Sundays all of them are shut, as everywhere in Germany. Shared by the server
 * and the client.
 */

/** From when until when, Monday to Saturday. Whole hours, 24 for midnight. */
export const HOURS = {
  market: { from: 7, to: 22 },
  cafe: { from: 7, to: 19 },
  post: { from: 8, to: 18 },
  // The Ausländerbehörde, the Agentur für Arbeit and the registry office.
  office: { from: 8, to: 18 },
  doner: { from: 10, to: 24 },
  pub: { from: 15, to: 24 },
} as const
export type OpensId = keyof typeof HOURS

/** A moment in the game as a date, for `Intl`. A game day is a calendar day. */
export const gameDate = (at: number) =>
  new Date(at * ((24 * 3_600_000) / GAME_DAY))

export const isSunday = (at: number) => gameDate(at).getUTCDay() === 0

export function isOpenAt(id: OpensId, at: number): boolean {
  const { from, to } = HOURS[id]
  const hour = hourAt(at)
  return !isSunday(at) && hour >= from && hour < to
}

/** When it opens next. For a place that is shut. */
export function opensNext(id: OpensId, now: number): number {
  let opens = Math.floor(now / GAME_DAY) * GAME_DAY + HOURS[id].from * GAME_HOUR
  while (opens <= now || isSunday(opens)) opens += GAME_DAY
  return opens
}

const time = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
})
const weekday = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  timeZone: 'UTC',
})
const short = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  timeZone: 'UTC',
})

/** Why nobody gets in right now, in a few words. Null while it is open. */
export function closedNow(id: OpensId, now: number): string | null {
  if (isOpenAt(id, now)) return null
  if (isSunday(now)) return 'Closed on Sundays'
  const opens = opensNext(id, now)
  // On a Saturday night, the next morning is not the next opening.
  const day =
    opens - now > GAME_DAY ? `${weekday.format(gameDate(opens))}, ` : ''
  return `Closed until ${day}${time.format(gameDate(opens))}`
}

/** The same for the map, where there is little room. */
export function opensAgain(id: OpensId, now: number): string | null {
  if (isOpenAt(id, now)) return null
  const opens = gameDate(opensNext(id, now))
  const day = opens.getUTCDate() !== gameDate(now).getUTCDate()
  return `Opens ${day ? `${short.format(opens)} ` : ''}${time.format(opens)}`
}

/** Jobs that somebody else has to open the door for. The others always go on. */
const WORKPLACES: Readonly<Record<string, OpensId>> = {
  cafe: 'cafe',
  spit: 'doner',
  shelves: 'market',
}
/** Where a job is done, if that is a place that shuts. */
export const workplaceOf = (shiftId: string): OpensId | null =>
  Object.hasOwn(WORKPLACES, shiftId) ? WORKPLACES[shiftId] : null
export function jobClosed(shiftId: string, now: number) {
  const place = workplaceOf(shiftId)
  return place && closedNow(place, now)
}

/** Features whose places are shut together, by the name of the feature. */
const OF_FEATURE: Readonly<Record<string, OpensId>> = {
  doner: 'doner',
  offices: 'office',
}
/** Whether there is any use in sending people to a feature in town now. */
export const isWorthATrip = (feature: string, now: number) =>
  !Object.hasOwn(OF_FEATURE, feature) || isOpenAt(OF_FEATURE[feature], now)
