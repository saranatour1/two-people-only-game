import { MathUtils } from 'three'
import { GAME_HOUR } from '../../../convex/lib/clock.ts'

const { lerp, smoothstep } = MathUtils

/** How long the weather stays the same, and how long it takes to change. */
const WEATHER_LASTS_MS = 3 * GAME_HOUR
const CHANGE = GAME_HOUR

/** Months count from 0, as in a Date. */
const COLD_MONTHS = [11, 0, 1]
const LEAFLESS = [10, 11, 0, 1, 2]

export type Weather = {
  /** From a clear sky to a grey lid. All of these go from 0 to 1. */
  clouds: number
  rain: number
  snow: number
  /** How white the town is. */
  lying: number
  /** How wet the streets are. */
  wet: number
  /** Whether it is winter, so there is snow instead of rain. */
  cold: boolean
  /** Whether the trees have lost their leaves. */
  bare: boolean
}

/** Any number to one between 0 and 1, always the same one. */
const seededDice = (value: number) => {
  const mixed = Math.sin(value * 12.9898 + 4.1414) * 43758.5453
  return mixed - Math.floor(mixed)
}

/** From a high at 0 to a low at 1. */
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

/**
 * The weather at a moment, worked out from nothing but the time, so that both
 * of you stand in the same rain. The month is the real one.
 */
export function weatherAt(at: number): Weather {
  const month = new Date(at).getUTCMonth()
  const cold = COLD_MONTHS.includes(month)
  const falls = fallAt(at)
  // Puddles and fresh snow outlast the clouds they came from.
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
