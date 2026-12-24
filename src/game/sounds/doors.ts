import { finish, resonance, wander } from './shape.ts'
import type { Dice } from './shape.ts'

/** Doors, and hands on them. Every sound is things that hit or rub each other. */

/** What rings when something is hit: pitch, how loud, and for how many seconds. */
type Rings = ReadonlyArray<readonly [pitch: number, loud: number, long: number]>

const WOOD: Rings = [
  [92, 1, 0.09],
  [148, 0.8, 0.07],
  [233, 0.6, 0.055],
  [371, 0.42, 0.04],
  [596, 0.28, 0.026],
  [1010, 0.16, 0.015],
]
/** The tongue of a lock and the plate it falls into. */
const LATCH_RINGS: Rings = [
  [640, 0.35, 0.018],
  [1720, 0.6, 0.016],
  [2890, 0.7, 0.013],
  [4350, 0.45, 0.01],
  [6100, 0.25, 0.007],
]
const CAR: Rings = [
  [68, 1, 0.1],
  [121, 0.9, 0.075],
  [205, 0.5, 0.05],
  [480, 0.22, 0.03],
  [1240, 0.1, 0.02],
]
/** Thin and hard, with a short ring to it. */
const CHINA_RINGS: Rings = [
  [1380, 0.5, 0.05],
  [2470, 0.8, 0.045],
  [3910, 0.7, 0.035],
  [5640, 0.45, 0.025],
  [7820, 0.25, 0.015],
]
/** Thin steel. It would like to ring, and the paint does not let it. */
const SHEET_METAL_RINGS: Rings = [
  [310, 0.8, 0.07],
  [527, 0.7, 0.06],
  [893, 0.5, 0.045],
  [1460, 0.35, 0.03],
  [2310, 0.2, 0.02],
]
/** A brass bar in a doorbell. Its overtones do not fit, as in any bar. */
const bar = (pitch: number): Rings => [
  [pitch, 1, 0.55],
  [pitch * 2.756, 0.3, 0.2],
  [pitch * 5.404, 0.12, 0.07],
]

const blank = (rate: number, seconds: number) =>
  new Float32Array(Math.ceil(rate * seconds))

/** Hits something once. No two hits land on quite the same place. */
function hit(
  samples: Float32Array,
  rate: number,
  dice: Dice,
  what: Rings,
  {
    at,
    loud,
    dull = 0.0012,
  }: {
    at: number
    loud: number
    /** Seconds the two touch. A knuckle is soft, a lock is not. */
    dull?: number
  },
) {
  const start = Math.round(at * rate)
  for (const [pitch, share, long] of what) {
    const own = pitch * (0.985 + dice() * 0.03)
    const much = loud * share * (0.8 + dice() * 0.4)
    const end = Math.min(samples.length, start + Math.ceil(long * 7 * rate))
    for (let index = start; index < end; index++) {
      const since = (index - start) / rate
      samples[index] +=
        much *
        Math.sin(2 * Math.PI * own * since) *
        Math.exp(-since / long) *
        (1 - Math.exp(-since / dull))
    }
  }
  // The touch itself.
  const end = Math.min(samples.length, start + Math.ceil(dull * 8 * rate))
  for (let index = start; index < end; index++)
    samples[index] +=
      loud *
      0.35 *
      (dice() * 2 - 1) *
      Math.exp(-(index - start) / rate / (dull * 1.6))
}

/** Air or rubber: noise around one pitch that comes and goes. */
function rush(
  samples: Float32Array,
  rate: number,
  dice: Dice,
  {
    at,
    long,
    loud,
    pitch,
    wide,
  }: { at: number; long: number; loud: number; pitch: number; wide: number },
) {
  const start = Math.round(at * rate)
  const count = Math.min(samples.length - start, Math.round(long * rate))
  const air = resonance(rate)
  air.tune(pitch, wide)
  let before = 0
  for (let index = 0; index < count; index++) {
    const out = air.push(dice() * 2 - 1)
    samples[start + index] +=
      (out - before * 0.95) * loud * Math.sin((Math.PI * index) / count) ** 2
    before = out
  }
}

/** How long glass doors take, at their own speed. */
export const SLIDING_SECONDS = 1.15

/** Glass doors of a shop: a motor, wheels in a rail, and a soft stop. */
export function slidingDoor(rate: number, dice: Dice) {
  const long = SLIDING_SECONDS
  const samples = blank(rate, 1.6)
  const rail = resonance(rate)
  rail.tune(620, 700)
  const bumps = wander(dice, rate, 38)
  let turn = 0
  for (let index = 0; index < long * rate; index++) {
    const share = index / (long * rate)
    // It starts gently, and brakes before it arrives.
    const speed = Math.sin(Math.PI * share) ** 0.55
    turn += (70 + 150 * speed) / rate
    const motor =
      Math.sin(2 * Math.PI * turn) +
      0.5 * Math.sin(4 * Math.PI * turn) +
      0.3 * Math.sin(10 * Math.PI * turn)
    samples[index] +=
      speed *
      (motor * 0.035 + rail.push(dice() * 2 - 1) * (0.55 + 0.3 * bumps()))
  }
  rush(samples, rate, dice, {
    at: 0.05,
    long: 1,
    loud: 0.2,
    pitch: 2600,
    wide: 2600,
  })
  hit(samples, rate, dice, WOOD, { at: long, loud: 0.35, dull: 0.006 })
  return finish(samples, rate, 0.28)
}

/** A bumper that meets a wall, and everything in the car that is loose. */
export function crunch(rate: number, dice: Dice) {
  const samples = blank(rate, 0.8)
  hit(samples, rate, dice, CAR, { at: 0, loud: 1, dull: 0.002 })
  hit(samples, rate, dice, SHEET_METAL_RINGS, { at: 0.004, loud: 0.5 })
  hit(samples, rate, dice, CAR, { at: 0.06, loud: 0.35, dull: 0.004 })
  for (let part = 0; part < 5; part++)
    hit(samples, rate, dice, part % 2 ? LATCH_RINGS : SHEET_METAL_RINGS, {
      at: 0.05 + part * 0.05 + dice() * 0.03,
      loud: 0.16 * 0.75 ** part,
    })
  return finish(samples, rate, 0.6)
}

/** A good plate on a stone floor, and then all of its pieces. */
export function shatter(rate: number, dice: Dice) {
  const samples = blank(rate, 1.3)
  hit(samples, rate, dice, WOOD, { at: 0, loud: 0.3 })
  hit(samples, rate, dice, CHINA_RINGS, { at: 0, loud: 1 })
  for (let piece = 0; piece < 14; piece++)
    hit(samples, rate, dice, piece % 3 ? LATCH_RINGS : CHINA_RINGS, {
      at: 0.03 + (piece / 14) ** 1.6 * 0.8 + dice() * 0.03,
      loud: 0.55 * 0.84 ** piece,
    })
  return finish(samples, rate, 0.6)
}

/** Three knuckles, the last a little firmer. */
export function knocking(rate: number, dice: Dice) {
  const samples = blank(rate, 0.85)
  ;[0, 0.17, 0.345].forEach((after, index) =>
    hit(samples, rate, dice, WOOD, {
      at: after + dice() * 0.012,
      loud: 0.8 + index * 0.1,
      dull: 0.0016,
    }),
  )
  return finish(samples, rate, 0.5)
}

/** Ding, dong. */
export function dingDong(rate: number, dice: Dice) {
  const samples = blank(rate, 2.6)
  hit(samples, rate, dice, bar(659), { at: 0, loud: 0.8, dull: 0.0006 })
  hit(samples, rate, dice, bar(523), { at: 0.42, loud: 0.9, dull: 0.0006 })
  return finish(samples, rate, 0.25)
}
