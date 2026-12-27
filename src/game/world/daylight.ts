import { Color, MathUtils, Vector3 } from 'three'
import { hourAt } from '../../../convex/lib/clock.ts'
import { serverNow, timeAtHome } from '../clock.ts'
import { weatherAt } from '../../../convex/lib/weather.ts'

const { smoothstep } = MathUtils

const SUNRISE = 6
const SUNSET = 21
const NOON_SUN_HEIGHT = { up: 0.742, south: 0.67 }
const LOWEST_SUN = 0.13

const MOON = new Vector3(-0.6, 0.48, 0.64).normalize()
const LOW_SUN = new Color('#ff9a4f')
const HIGH_SUN = new Color('#ffeed6')
const MOONLIGHT = new Color('#a9c0ff')

export type Daylight = {
  hour: number
  sun: Vector3
  moon: Vector3
  dark: number
  glow: number
  light: { from: Vector3; color: Color; strength: number }
  awake: number
  clouds: number
}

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

const SUN_STEP = 0.002

let last: Daylight | undefined
let lastAt = 0
export function daylight() {
  const now = serverNow()
  if (!last || Math.abs(now - lastAt) > 40) {
    const before = last?.light.from
    last = daylightAt(hourAt(timeAtHome(now)), weatherAt(now).clouds)
    if (before && before.angleTo(last.light.from) < SUN_STEP)
      last.light.from = before
    lastAt = now
  }
  return last
}
