import { finish, resonance } from '../../sounds/shape'
import type { Dice } from '../../sounds/shape'

/** The clicker of a dog school: a bit of sheet metal that goes in, and out again. */
export function click(rate: number, dice: Dice) {
  const samples = new Float32Array(Math.ceil(rate * 0.12))
  for (const { at, pitch, loud } of [
    { at: 0, pitch: 2_900, loud: 1 },
    { at: 0.055, pitch: 3_500, loud: 0.7 },
  ]) {
    const metal = resonance(rate)
    metal.tune(pitch * (0.97 + dice() * 0.06), 420)
    for (let index = Math.round(at * rate); index < samples.length; index++) {
      const since = index / rate - at
      samples[index] +=
        metal.push((dice() * 2 - 1) * Math.exp(-since / 0.002)) *
        loud *
        Math.exp(-since / 0.018)
    }
  }
  return finish(samples, rate, 0.3)
}
