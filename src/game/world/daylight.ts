import { Color, MathUtils, Vector3 } from 'three'
import { hourAt } from '../../../convex/lib/clock.ts'
import { serverNow } from '../clock.ts'
import { weatherAt } from './weather.ts'

const { smoothstep } = MathUtils

const SUNRISE = 6
const SUNSET = 21
/** How high the sun is at noon, as the sine and the cosine of the angle. */
const NOON_SUN_HEIGHT = { up: 0.742, south: 0.67 }
/** Shadows of a light right on the horizon would never end. */
const LOWEST_SUN = 0.13

const MOON = new Vector3(-0.6, 0.48, 0.64).normalize()
const LOW_SUN = new Color('#ff9a4f')
const HIGH_SUN = new Color('#ffeed6')
const MOONLIGHT = new Color('#a9c0ff')

export type Daylight = {
  hour: number
  /** Where the sun is, also below the horizon. x is east, z is south. */
  sun: Vector3
  moon: Vector3
  /** 0 by day, 1 at night, and in between while the sun rises or sets. */
  dark: number
  /** 1 while the sun is on the horizon and colours the sky. */
  glow: number
  /** What throws the shadows: the sun, and the moon once it is gone. */
  light: { from: Vector3; color: Color; strength: number }
  /** How many homes have a lamp on, from 0 to 1. */
  awake: number
  /** From a clear sky at 0 to a grey one at 1. */
  clouds: number
}

/** The light at an hour of the day, under that many clouds. */
export function daylightAt(hour: number, clouds = 0): Daylight {
  const day = hour >= SUNRISE && hour < SUNSET
  const since = (hour - (day ? SUNRISE : SUNSET) + 24) % 24
  const length = day ? SUNSET - SUNRISE : 24 - SUNSET + SUNRISE
  const angle = (since / length + (day ? 0 : 1)) * Math.PI
  const sun = new Vector3(
    Math.cos(angle),
    Math.sin(angle) * NOON_SUN_HEIGHT.up,
    Math.sin(angle) * NOON_SUN_HEIGHT.south,
  )
  const dark = 1 - smoothstep(sun.y, -0.2, 0.12)
  const bright = smoothstep(sun.y, -0.01, 0.3)
  const moonlit = smoothstep(-sun.y, 0.02, 0.2)
  const sunny = sun.y > -0.01
  const from = (sunny ? sun : MOON).clone()
  from.y = Math.max(LOWEST_SUN, from.y)
  return {
    hour,
    sun,
    moon: MOON,
    dark,
    glow:
      (1 - smoothstep(Math.abs(sun.y - 0.03), 0.02, 0.3)) * (1 - 0.8 * clouds),
    light: {
      from: from.normalize(),
      color: sunny
        ? LOW_SUN.clone().lerp(HIGH_SUN, smoothstep(sun.y, 0.05, 0.4))
        : MOONLIGHT,
      strength: (sunny ? bright * 3.6 : moonlit * 0.55) * (1 - 0.86 * clouds),
    },
    // People switch it on when it gets dark, and go to bed one by one.
    awake:
      hour > 12
        ? 0.72 * dark * (1 - 0.65 * smoothstep(hour, 22, 24))
        : dark *
          Math.max(
            0.06,
            0.25 * (1 - smoothstep(hour, 0, 1.5)),
            0.4 * smoothstep(hour, 4.8, 6),
          ),
    clouds,
  }
}

/** Radians that the sun moves before the shadows go along, which are kept. */
const SUN_STEP = 0.002

let last: Daylight | undefined
let lastAt = 0
/** The light right now. It is the same for both of you. */
export function daylight() {
  const now = serverNow()
  if (!last || Math.abs(now - lastAt) > 40) {
    const before = last?.light.from
    last = daylightAt(hourAt(now), weatherAt(now).clouds)
    if (before && before.angleTo(last.light.from) < SUN_STEP)
      last.light.from = before
    lastAt = now
  }
  return last
}
