import { MathUtils } from 'three'
import { GAME_HOUR } from '../../../convex/lib/clock.ts'

const { lerp, smoothstep } = MathUtils

const WEATHER_LASTS_MS = 3 * GAME_HOUR
const CHANGE = GAME_HOUR

const COLD_MONTHS = [11, 0, 1]
const LEAFLESS = [10, 11, 0, 1, 2]

export type Weather = {
  clouds: number
  rain: number
  snow: number
  lying: number
  wet: number
  cold: boolean
  bare: boolean
}

const seededDice = (value: number) => {
  const mixed = Math.sin(value * 12.9898 + 4.1414) * 43758.5453
  return mixed - Math.floor(mixed)
}

function pressure(at: number) {
  const spell = Math.floor(at / WEATHER_LASTS_MS)
  const since = at - spell * WEATHER_LASTS_MS
  return lerp(
    seededDice(spell - 1),
    seededDice(spell),
    smoothstep(since, 0, CHANGE),
  )
}
const fallAt = (at: number) => smoothstep(pressure(at), 0.62, 0.86)

export function weatherAt(at: number): Weather {
  const month = new Date(at).getUTCMonth()
  const cold = COLD_MONTHS.includes(month)
  const falls = fallAt(at)
  const before = Math.max(
    falls,
    fallAt(at - GAME_HOUR),
    fallAt(at - WEATHER_LASTS_MS),
  )
  return {
    clouds: smoothstep(pressure(at), 0.3, 0.66),
    rain: cold ? 0 : falls,
    snow: cold ? falls : 0,
    lying: cold ? 0.78 + 0.22 * before : 0,
    wet: cold ? 0 : Math.max(falls, fallAt(at - GAME_HOUR) * 0.8),
    cold,
    bare: LEAFLESS.includes(month),
  }
}
