import { play } from '../../sounds/play'
import { finish, resonance } from '../../sounds/shape'
import type { Dice } from '../../sounds/shape'

/**
 * One lick: a wet tongue that lets go with a small click, and then drags. The
 * larger the mouth, the deeper and the longer.
 */
const lick =
  (pitch: number, long: number) =>
  (rate: number, dice: Dice): Float32Array => {
    const samples = new Float32Array(Math.ceil(rate * long))
    const mouth = resonance(rate)
    const wet = resonance(rate)
    const high = pitch * (0.92 + dice() * 0.16)
    wet.tune(high * 2.9, high * 1.4)
    /** Small bubbles that burst on the way. */
    let bubble = 0
    for (let index = 0; index < samples.length; index++) {
      const share = index / samples.length
      // The mouth gets smaller as the tongue goes back in.
      if (index % 64 === 0) mouth.tune(high * (1.35 - 0.6 * share), high * 0.35)
      const noise = dice() * 2 - 1
      const click = Math.exp(-index / rate / 0.004)
      const drag = Math.sin(Math.PI * Math.min(1, share * 1.25)) ** 2
      if (dice() < 90 / rate) bubble = 0.5 + dice() * 0.5
      bubble *= 0.985
      samples[index] =
        mouth.push(noise * (click * 2 + drag * 0.55 + bubble * 0.8 * drag)) +
        wet.push(noise) * (click * 0.6 + drag * 0.16)
    }
    return finish(samples, rate, 0.34)
  }

const LICK = { cat: lick(1_050, 0.12), dog: lick(520, 0.24) } as const

export const lap = (species: 'cat' | 'dog', volume: number) =>
  play(LICK[species], { volume, speed: 0.94 + Math.random() * 0.12 })
