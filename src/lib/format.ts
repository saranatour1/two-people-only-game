import { GAME_DAY, GAME_HOUR, GAME_MINUTE } from '../../convex/lib/clock.ts'
import { gameDate } from '../../convex/lib/hours.ts'

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})
const signedMoney = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
})
const count = new Intl.NumberFormat('en-US')
const stamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const day = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const left = new Intl.DateTimeFormat('en-GB', {
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'UTC',
})
const gameTime = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
})

const gameDay = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  timeZone: 'UTC',
})

const minutes = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'minute',
  maximumFractionDigits: 1,
})

const SPANS = [
  { unit: 'day', ms: GAME_DAY },
  { unit: 'hour', ms: GAME_HOUR },
  { unit: 'minute', ms: GAME_MINUTE },
].map(({ unit, ms }) => ({
  ms,
  text: new Intl.NumberFormat('en-US', {
    style: 'unit',
    unit,
    unitDisplay: 'long',
    maximumFractionDigits: 0,
  }),
}))

const twoDigits = new Intl.NumberFormat('en-US', { minimumIntegerDigits: 2 })

export const formatGameSpan = (ms: number) => {
  const minutes = Math.max(0, Math.floor(ms / GAME_MINUTE))
  return `${count.format(Math.floor(minutes / 60))}:${twoDigits.format(minutes % 60)}`
}
export const formatGameLength = (length: number) => {
  const { ms, text } = SPANS.find(({ ms }) => length >= ms) ?? SPANS.at(-1)!
  return text.format(Math.floor(length / ms))
}
export const formatGameTime = (at: number) => gameTime.format(gameDate(at))
export const formatGameDay = (at: number) => gameDay.format(gameDate(at))
export const formatMinutes = (ms: number) => minutes.format(ms / 60_000)
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1)
export const formatLeft = (ms: number) => left.format(Math.max(0, ms))
export const formatMoney = (euros: number) => money.format(euros)
export const formatSignedMoney = (euros: number) => signedMoney.format(euros)
export const formatCount = (value: number) => count.format(value)
export const formatStamp = (time: number) => stamp.format(time)
export const formatDay = (time: number) => day.format(time)
