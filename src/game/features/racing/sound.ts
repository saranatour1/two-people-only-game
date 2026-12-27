import { play } from '../../sounds/play'

const PITCH = 660

function tone(rate: number) {
  const samples = new Float32Array(Math.ceil(rate * 0.45))
  for (let i = 0; i < samples.length; i++) {
    const at = i / rate
    const loud = Math.min(1, at / 0.005) * Math.exp(-at * 9)
    samples[i] =
      loud *
      (Math.sin(at * PITCH * Math.PI * 2) +
        0.2 * Math.sin(at * PITCH * Math.PI * 6)) *
      0.7
  }
  return samples
}

export const lamp = () => play(tone, { volume: 0.25 })
export const go = () => play(tone, { volume: 0.35, speed: 1.5 })
export function finished() {
  play(tone, { volume: 0.25, speed: 1.2 })
  play(tone, { volume: 0.3, speed: 1.8, after: 0.16 })
}
