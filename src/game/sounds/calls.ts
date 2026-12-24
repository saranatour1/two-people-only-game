import { finish, resonance, wander } from './shape.ts'
import type { Dice } from './shape.ts'

/** What people do with their lips to make a pet come. */

/** How many there are in one breath, and how many seconds each takes. */
const PS = { count: 6, every: 0.185 }
/** Lips that open, before the hiss behind the teeth. */
const POP_SECONDS = 0.012

/** Pspspsps. */
export function psps(rate: number, dice: Dice) {
  const samples = new Float32Array(
    Math.ceil(rate * (PS.count * PS.every + 0.12)),
  )
  const teeth = resonance(rate)
  const air = resonance(rate)
  const lips = resonance(rate)
  air.tune(9_200, 3_200)
  lips.tune(900, 1_100)
  let start = 0
  for (let one = 0; one < PS.count; one++) {
    // No two are quite the same, and the last one runs out of breath.
    const long = PS.every * (0.62 + dice() * 0.12)
    const last = one === PS.count - 1
    const loud = (0.8 + dice() * 0.2) * (last ? 0.75 : 1)
    teeth.tune(6_300 + dice() * 700, 1_500)
    const from = Math.round(start * rate)
    const count = Math.round((long + (last ? 0.05 : 0)) * rate)
    for (let index = 0; index < count; index++) {
      const since = index / rate
      const noise = dice() * 2 - 1
      const pop = Math.exp(-since / POP_SECONDS) * (since < 0.06 ? 1 : 0)
      const share = index / count
      const hiss = Math.min(1, since / 0.022) * (1 - share) ** 0.7
      samples[from + index] +=
        loud *
        (lips.push(noise) * pop * 3.5 +
          (teeth.push(noise) + air.push(noise) * 0.5) * hiss)
    }
    start += PS.every * (0.94 + dice() * 0.12)
  }
  return finish(samples, rate, 0.4)
}

/** Two notes through the lips: up, and then up from below to further up. */
const NOTES = [
  { at: 0, long: 0.24, from: 1_150, to: 1_750 },
  { at: 0.32, long: 0.42, from: 1_250, to: 2_250 },
] as const

/** A whistle, for whoever does not care about psps. */
export function whistle(rate: number, dice: Dice) {
  const samples = new Float32Array(Math.ceil(rate * 0.8))
  const wobble = wander(dice, rate, 14)
  const breath = resonance(rate)
  for (const { at, long, from, to } of NOTES) {
    const start = Math.round(at * rate)
    const count = Math.round(long * rate)
    let turn = 0
    for (let index = 0; index < count; index++) {
      const share = index / count
      const pitch =
        (from + (to - from) * share * share * (3 - 2 * share)) *
        (1 + wobble() * 0.008)
      // Often enough to follow the note.
      if (index % 64 === 0) breath.tune(pitch, 500)
      turn += pitch / rate
      const loud = Math.min(1, share / 0.12) * Math.min(1, (1 - share) / 0.25)
      samples[start + index] +=
        loud *
        (Math.sin(2 * Math.PI * turn) +
          0.06 * Math.sin(4 * Math.PI * turn) +
          breath.push(dice() * 2 - 1) * 0.35)
    }
  }
  return finish(samples, rate, 0.24)
}
