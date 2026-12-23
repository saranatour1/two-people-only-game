import { GAME_HOUR } from '../../convex/lib/clock.ts'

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
const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' })
const stamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})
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

const minutes = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'minute',
  maximumFractionDigits: 1,
})

/** What a clock in the game says at a moment, such as 18:05. */
export const formatGameTime = (at: number) =>
  gameTime.format(at * (3_600_000 / GAME_HOUR))
/** How long something takes for whoever plays, not in the time of the game. */
export const formatMinutes = (ms: number) => minutes.format(ms / 60_000)
/** Minutes and seconds to go, for anything shorter than an hour. */
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1)
export const formatLeft = (ms: number) => left.format(Math.max(0, ms))
export const formatMoney = (euros: number) => money.format(euros)
export const formatSignedMoney = (euros: number) => signedMoney.format(euros)
export const formatCount = (value: number) => count.format(value)
export const formatClock = (time: number) => clock.format(time)
export const formatStamp = (time: number) => stamp.format(time)
