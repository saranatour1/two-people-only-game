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
const LATCH: Rings = [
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
/** Glasses in a cupboard that did nothing wrong. */
const GLASSES: Rings = [
  [2350, 0.5, 0.12],
  [3120, 0.45, 0.1],
  [4480, 0.35, 0.08],
  [5930, 0.2, 0.06],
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

/** A hinge that sticks and lets go, many times a second. */
function hinge(
  samples: Float32Array,
  rate: number,
  dice: Dice,
  { at, long, loud }: { at: number; long: number; loud: number },
) {
  const start = Math.round(at * rate)
  const count = Math.min(samples.length - start, Math.round(long * rate))
  const planks = [resonance(rate), resonance(rate), resonance(rate)]
  planks[0].tune(690, 90)
  planks[1].tune(1420, 160)
  planks[2].tune(2380, 260)
  const mood = wander(dice, rate, 7)
  let wait = 0
  for (let index = 0; index < count; index++) {
    const share = index / count
    let push = 0
    wait -= 1
    if (wait <= 0) {
      push = 0.6 + dice() * 0.6
      wait = rate / ((95 + 90 * share + 45 * mood()) * (0.9 + dice() * 0.2))
    }
    const out = planks.reduce((sum, plank) => sum + plank.push(push), 0)
    samples[start + index] += out * loud * Math.sin(Math.PI * share)
  }
}

/** The front door: handle, hinge, and back into the lock behind you. */
export function frontDoor(rate: number, dice: Dice) {
  const samples = blank(rate, 1.5)
  hit(samples, rate, dice, LATCH, { at: 0.01, loud: 0.3 })
  hit(samples, rate, dice, LATCH, { at: 0.1, loud: 0.42 })
  hit(samples, rate, dice, WOOD, { at: 0.115, loud: 0.12 })
  hinge(samples, rate, dice, { at: 0.2, long: 0.42, loud: 0.5 })
  rush(samples, rate, dice, {
    at: 0.55,
    long: 0.38,
    loud: 0.12,
    pitch: 300,
    wide: 500,
  })
  hit(samples, rate, dice, WOOD, { at: 0.9, loud: 0.8, dull: 0.003 })
  hit(samples, rate, dice, LATCH, { at: 0.925, loud: 0.5 })
  return finish(samples, rate, 0.4)
}

/** Glass doors of a shop: a motor, wheels in a rail, and a soft stop. */
export function slidingDoor(rate: number, dice: Dice) {
  const long = 1.15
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

export function carDoor(rate: number, dice: Dice) {
  const samples = blank(rate, 0.75)
  hit(samples, rate, dice, CAR, { at: 0.03, loud: 1, dull: 0.003 })
  hit(samples, rate, dice, LATCH, { at: 0.042, loud: 0.22 })
  hit(samples, rate, dice, LATCH, { at: 0.075, loud: 0.12 })
  rush(samples, rate, dice, {
    at: 0,
    long: 0.1,
    loud: 0.25,
    pitch: 260,
    wide: 400,
  })
  return finish(samples, rate, 0.55)
}

/** Somebody has left the discussion. */
export function slam(rate: number, dice: Dice) {
  const samples = blank(rate, 1.3)
  hit(samples, rate, dice, WOOD, { at: 0, loud: 1.4, dull: 0.0008 })
  hit(samples, rate, dice, CAR, { at: 0.002, loud: 0.9 })
  hit(samples, rate, dice, LATCH, { at: 0.006, loud: 0.5 })
  // The frame gives it back, and then the whole room does.
  hit(samples, rate, dice, WOOD, { at: 0.055, loud: 0.35, dull: 0.003 })
  rush(samples, rate, dice, {
    at: 0.01,
    long: 0.7,
    loud: 0.22,
    pitch: 190,
    wide: 300,
  })
  for (let glass = 0; glass < 6; glass++)
    hit(samples, rate, dice, GLASSES, {
      at: 0.09 + glass * 0.055 + dice() * 0.03,
      loud: 0.07 * 0.75 ** glass,
      dull: 0.0004,
    })
  return finish(samples, rate, 0.85)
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
