import { finish, resonance, wander } from './shape.ts'
import type { Dice } from './shape.ts'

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
