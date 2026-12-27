import { SHIFTS } from './catalog.ts'
import type { ShiftId } from './catalog.ts'
import { GAME_DAY, GAME_HOUR, hourAt } from './clock.ts'

export const HOURS = {
  market: { from: 7, to: 22 },
  cafe: { from: 7, to: 19 },
  post: { from: 8, to: 18 },
  office: { from: 8, to: 18 },
  doner: { from: 10, to: 24 },
  pub: { from: 15, to: 24 },
  street: { from: 8, to: 20 },
  station: { from: 6, to: 22 },
  museum: { from: 10, to: 18 },
  bowling: { from: 12, to: 24 },
  watch: { from: 18, to: 24 },
} as const
export type OpensId = keyof typeof HOURS

export const gameDate = (at: number) =>
  new Date(at * ((24 * 3_600_000) / GAME_DAY))

export const isSunday = (at: number) => gameDate(at).getUTCDay() === 0

export function isOpenAt(id: OpensId, at: number): boolean {
  const { from, to } = HOURS[id]
  const hour = hourAt(at)
  return !isSunday(at) && hour >= from && hour < to
}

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

export const timeAt = (at: number) => time.format(gameDate(at))

export function closedNow(
  id: OpensId,
  now: number,
  what = 'Closed',
): string | null {
  if (isOpenAt(id, now)) return null
  if (isSunday(now)) return `${what} on Sundays`
  const opens = opensNext(id, now)
  const day =
    opens - now > GAME_DAY ? `${weekday.format(gameDate(opens))}, ` : ''
  return `${what} until ${day}${timeAt(opens)}`
}

export function opensAgain(
  id: OpensId,
  now: number,
  what = 'Opens',
): string | null {
  if (isOpenAt(id, now)) return null
  const opens = gameDate(opensNext(id, now))
  const day = opens.getUTCDate() !== gameDate(now).getUTCDate()
  return `${what} ${day ? `${short.format(opens)} ` : ''}${time.format(opens)}`
}

const WORKPLACES: Readonly<Record<ShiftId, OpensId>> = {
  flyers: 'street',
  cafe: 'cafe',
  luggage: 'station',
  spit: 'doner',
  shelves: 'market',
  guard: 'museum',
  night: 'watch',
}

export function jobClosed(shiftId: ShiftId, now: number): string | null {
  return closedNow(WORKPLACES[shiftId], now, 'No work')
}

export function jobStarts(shiftId: ShiftId, now: number): string | null {
  return opensAgain(WORKPLACES[shiftId], now, 'Starts')
}

export function noWork(now: number): string | null {
  const places = SHIFTS.map(({ id }) => WORKPLACES[id])
  if (places.some((place) => isOpenAt(place, now))) return null
  const [first] = places.sort((a, b) => opensNext(a, now) - opensNext(b, now))
  return closedNow(first, now, 'No work')
}

const OF_FEATURE: Readonly<Record<string, OpensId>> = {
  doner: 'doner',
  offices: 'office',
}
export const isWorthATrip = (feature: string, now: number) =>
  !Object.hasOwn(OF_FEATURE, feature) || isOpenAt(OF_FEATURE[feature], now)
