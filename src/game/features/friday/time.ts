import { GAME_DAY, GAME_HOUR } from '../../../../convex/lib/clock.ts'
import { gameDate } from '../../../../convex/lib/hours.ts'

const FRIDAY = 5
const STARTS_AT = 18
const ENDS_AT = 24
const TOLD_FROM = 15

export const STARTS = `${STARTS_AT}:00`
export const ENDS = `${ENDS_AT}:00`

export const lastFriday = (at: number) => {
  const today = Math.floor(at / GAME_DAY)
  const ago = (gameDate(at).getUTCDay() - FRIDAY + 7) % 7
  const midnight = (today - ago) * GAME_DAY
  return {
    toldFrom: midnight + TOLD_FROM * GAME_HOUR,
    from: midnight + STARTS_AT * GAME_HOUR,
    to: midnight + ENDS_AT * GAME_HOUR,
  }
}

export const isFridayBeer = (at: number) => {
  const { from, to } = lastFriday(at)
  return at >= from && at < to
}
