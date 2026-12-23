/** What the sounds in this folder are worked out with, one sample at a time. */

/** From 0 up to 1, like `Math.random`. */
export type Dice = () => number

/** Values and when they are reached, in seconds. */
export type Curve = ReadonlyArray<readonly [at: number, value: number]>

/** The value of a curve at a time, going smoothly from each point to the next. */
export function on(curve: Curve, at: number) {
  if (at <= curve[0][0]) return curve[0][1]
  for (let index = 1; index < curve.length; index++) {
    const [end, to] = curve[index]
    if (at > end) continue
    const [start, from] = curve[index - 1]
    const share = (at - start) / (end - start)
    return from + (to - from) * share * share * (3 - 2 * share)
  }
  return curve[curve.length - 1][1]
}

/**
 * Something that rings at one pitch when it is pushed: a throat, a mouth or a
 * plank. `wide` is how many hertz around the pitch ring along. It leaves deep
 * sounds as loud as they were.
 */
export function resonance(rate: number) {
  let a = 1
  let b = 0
  let c = 0
  let one = 0
  let two = 0
  return {
    tune(pitch: number, wide: number) {
      c = -Math.exp((-2 * Math.PI * wide) / rate)
      b =
        2 *
        Math.exp((-Math.PI * wide) / rate) *
        Math.cos((2 * Math.PI * pitch) / rate)
      a = 1 - b - c
    },
    push(sample: number) {
      const out = a * sample + b * one + c * two
      two = one
      one = out
      return out
    },
  }
}

/** Wanders between -1 and 1, at about `speed` new directions a second. */
export function wander(dice: Dice, rate: number, speed: number) {
  let from = 0
  let to = dice() * 2 - 1
  let share = 0
  return () => {
    share += speed / rate
    if (share >= 1) {
      share -= 1
      from = to
      to = dice() * 2 - 1
    }
    return from + (to - from) * share * share * (3 - 2 * share)
  }
}

/** Makes the loudest sample `peak`, without a click at either end. */
export function finish(samples: Float32Array, rate: number, peak: number) {
  let mean = 0
  for (const sample of samples) mean += sample / samples.length
  let most = 0
  for (const sample of samples) most = Math.max(most, Math.abs(sample - mean))
  const edge = Math.min(samples.length / 2, Math.ceil(rate * 0.004))
  for (let index = 0; index < samples.length; index++) {
    const ends = Math.min(index, samples.length - 1 - index) / edge
    samples[index] =
      ((samples[index] - mean) / (most || 1)) * peak * Math.min(1, ends)
  }
  return samples
}
