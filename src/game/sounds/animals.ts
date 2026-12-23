import { finish, on, resonance, wander } from './shape.ts'
import type { Curve, Dice } from './shape.ts'

/**
 * Voices of cats and dogs. Cords in a throat buzz, breath hisses past them, and
 * the mouth lets some pitches through better than others. Moving the mouth is
 * what makes a meow a meow.
 */
type Voice = {
  /** How high the cords buzz. */
  pitch: Curve
  loud: Curve
  /** The three pitches that the mouth lets through, while it opens and closes. */
  mouth: readonly [Curve, Curve, Curve]
  /** How much breath there is next to the buzzing, from 0 to 1. */
  breath: Curve
  /** How uneven the cords are, from 0 to 1. A little is alive, a lot is angry. */
  rough: number
  /** How much weaker each overtone is. Below 1 is sharp, above 2 is soft. */
  soft: number
}

/** How often the mouth moves on, in samples. */
const MOVES = 32
/** Nothing in these voices matters above this pitch. */
const HIGHEST = 11_000

function speak(voice: Voice, rate: number, dice: Dice) {
  const length = voice.loud[voice.loud.length - 1][0]
  const samples = new Float32Array(Math.ceil(length * rate))
  const mouth = voice.mouth.map(() => resonance(rate))
  const drift = wander(dice, rate, 9)
  const shake = wander(dice, rate, 70)
  const tremble = wander(dice, rate, 45)
  const count = 40
  const strengths = Array.from(
    { length: count },
    (_, index) => 1 / (index + 1) ** voice.soft,
  )
  let turn = dice()
  let pitch = 0
  let loud = 0
  let breath = 0
  let overtones = 0
  let before = 0
  for (let index = 0; index < samples.length; index++) {
    if (index % MOVES === 0) {
      const at = index / rate
      pitch = on(voice.pitch, at)
      loud = on(voice.loud, at)
      breath = on(voice.breath, at)
      overtones = Math.min(count, Math.floor(HIGHEST / pitch))
      voice.mouth.forEach((curve, which) =>
        mouth[which].tune(on(curve, at), 130 + which * 130),
      )
    }
    turn +=
      (pitch * (1 + drift() * 0.012 + shake() * 0.05 * voice.rough)) / rate
    let buzz = 0
    for (let tone = 1; tone <= overtones; tone++)
      buzz += strengths[tone - 1] * Math.sin(2 * Math.PI * tone * turn)
    // Cords that are pushed too hard close properly only every second time.
    const uneven =
      1 +
      voice.rough * (0.45 * Math.sin(Math.PI * turn) + 0.4 * tremble() - 0.2)
    // Breath gets through while the cords are open.
    const open = 0.6 + 0.4 * Math.sin(2 * Math.PI * turn)
    let sample =
      buzz * uneven * (1 - breath) + (dice() * 2 - 1) * open * breath * 3
    for (const part of mouth) sample = part.push(sample)
    // Lips let go of high pitches more easily than of low ones.
    samples[index] = (sample - before * 0.94) * loud
    before = sample
  }
  return samples
}

const between = (dice: Dice, least: number, most: number) =>
  least + (most - least) * dice()

/** "Mia-ow": a closed mouth, a wide one, and a round one. */
export function meow(rate: number, dice: Dice) {
  const long = between(dice, 0.75, 1.15)
  const high = between(dice, 540, 690)
  return finish(
    speak(
      {
        pitch: [
          [0, high * 0.74],
          [long * 0.22, high],
          [long * 0.5, high * between(dice, 0.98, 1.06)],
          [long, high * 0.66],
        ],
        loud: [
          [0, 0],
          [long * 0.1, 0.25],
          [long * 0.3, 1],
          [long * 0.55, 0.85],
          [long * 0.85, 0.25],
          [long, 0],
        ],
        mouth: [
          [
            [0, 420],
            [long * 0.12, 560],
            [long * 0.42, 1350],
            [long * 0.95, 620],
          ],
          [
            [0, 2300],
            [long * 0.16, 2950],
            [long * 0.45, 2350],
            [long * 0.95, 1150],
          ],
          [
            [0, 4300],
            [long * 0.45, 4700],
            [long, 3900],
          ],
        ],
        breath: [
          [0, 0.1],
          [long * 0.4, 0.05],
          [long, 0.3],
        ],
        rough: 0.14,
        soft: 1.25,
      },
      rate,
      dice,
    ),
    rate,
    0.5,
  )
}

/** A wet cat, with its mouth wide open and no intention to close it. */
export function yowl(rate: number, dice: Dice) {
  const high = between(dice, 640, 820)
  return finish(
    speak(
      {
        pitch: [
          [0, high * 0.7],
          [0.12, high * 1.1],
          [0.3, high * 1.2],
          [0.62, high * 0.72],
        ],
        loud: [
          [0, 0],
          [0.07, 0.8],
          [0.32, 1],
          [0.62, 0],
        ],
        mouth: [
          [
            [0, 800],
            [0.14, 1650],
            [0.6, 1050],
          ],
          [
            [0, 2700],
            [0.3, 2900],
            [0.6, 2100],
          ],
          [
            [0, 4600],
            [0.6, 4500],
          ],
        ],
        breath: [
          [0, 0.15],
          [0.62, 0.3],
        ],
        rough: 0.75,
        soft: 0.95,
      },
      rate,
      dice,
    ),
    rate,
    0.55,
  )
}

/** Breath through the teeth of a cat that will not say it twice. */
export function hiss(rate: number, dice: Dice) {
  const long = between(dice, 0.7, 0.95)
  const samples = new Float32Array(Math.ceil(long * rate))
  const mouth = [resonance(rate), resonance(rate)]
  mouth[0].tune(2900, 1900)
  mouth[1].tune(6200, 3200)
  const spit = wander(dice, rate, 60)
  let before = 0
  for (let index = 0; index < samples.length; index++) {
    const at = index / rate
    const loud = Math.min(1, at / 0.035) * (1 - at / long) ** 0.7
    const breath = dice() * 2 - 1
    // Without the deep part, which only a wind has.
    const sharp = breath - before * 0.9
    before = breath
    samples[index] =
      mouth[1].push(mouth[0].push(sharp)) * loud * (0.8 + 0.3 * spit())
  }
  return finish(samples, rate, 0.35)
}

/** A cat that means it: low, long and never quite the same note. */
export function catGrowl(rate: number, dice: Dice) {
  const low = between(dice, 105, 130)
  return finish(
    speak(
      {
        pitch: [
          [0, low],
          [0.5, low * 1.35],
          [0.9, low * 1.2],
          [1.4, low * 0.9],
        ],
        loud: [
          [0, 0],
          [0.25, 0.8],
          [0.9, 1],
          [1.4, 0],
        ],
        mouth: [
          [
            [0, 520],
            [0.6, 760],
            [1.4, 560],
          ],
          [
            [0, 1500],
            [1.4, 1600],
          ],
          [[0, 3400]],
        ],
        breath: [[0, 0.2]],
        rough: 0.9,
        soft: 0.9,
      },
      rate,
      dice,
    ),
    rate,
    0.4,
  )
}

/** Seconds that a breath of a purring cat takes, out and then in. */
const OUT = 0.95
const IN = 0.7
export const PURR_SECONDS = 2 * (OUT + IN)

/**
 * The cords clap shut about 25 times a second, on the way out and on the way in,
 * and every clap goes through the whole cat. In is quieter, slower and has more
 * air in it.
 */
export function purr(rate: number, dice: Dice) {
  const samples = new Float32Array(Math.ceil(PURR_SECONDS * rate))
  const chest = resonance(rate)
  const throat = resonance(rate)
  const nose = resonance(rate)
  chest.tune(170, 120)
  throat.tune(430, 260)
  nose.tune(1250, 900)
  let next = 0
  let since = 1
  let clap = 0
  for (let index = 0; index < samples.length; index++) {
    const at = index / rate
    const breath = at % (OUT + IN)
    const isOut = breath < OUT
    const share = isOut ? breath / OUT : (breath - OUT) / IN
    // It never stops in between, but it does turn around.
    const strong =
      (isOut ? 1 : 0.62) * (0.12 + 0.88 * Math.sin(Math.PI * share) ** 0.6)
    if (at >= next) {
      next = at + (1 / (isOut ? 26.5 : 23.5)) * between(dice, 0.94, 1.06)
      since = 0
      clap = between(dice, 0.75, 1)
    }
    since += 1 / rate
    // A clap, a softer one as they come apart again, and air behind it.
    const snap =
      Math.exp(-since / 0.0035) +
      0.4 * Math.exp(-(((since - 0.014) / 0.003) ** 2))
    const air = (dice() * 2 - 1) * (snap * 1.1 + (isOut ? 0.05 : 0.11))
    const push = (snap * 0.55 + air) * clap * strong
    samples[index] =
      chest.push(push) * 0.45 + throat.push(push) * 0.9 + nose.push(push)
  }
  return finish(samples, rate, 0.5)
}

/** One bark: a cough with a voice in it. `high` is 1 for a calm dog. */
export function bark(rate: number, dice: Dice, high = 1) {
  const pitch = between(dice, 310, 370) * high
  const long = between(dice, 0.19, 0.25)
  return finish(
    speak(
      {
        pitch: [
          [0, pitch * 0.75],
          [long * 0.25, pitch * 1.35],
          [long, pitch * 0.55],
        ],
        loud: [
          [0, 0],
          [0.014, 1],
          [long * 0.4, 0.8],
          [long, 0],
        ],
        mouth: [
          [
            [0, 480 * high],
            [long * 0.3, 850 * high],
            [long, 480 * high],
          ],
          [
            [0, 1250],
            [long * 0.3, 1700],
            [long, 1100],
          ],
          [[0, 2900]],
        ],
        breath: [
          [0, 0.45],
          [long * 0.3, 0.2],
          [long, 0.5],
        ],
        rough: 0.65,
        soft: 0.95,
      },
      rate,
      dice,
    ),
    rate,
    0.6,
  )
}

export function dogGrowl(rate: number, dice: Dice) {
  const low = between(dice, 62, 78)
  return finish(
    speak(
      {
        pitch: [
          [0, low],
          [0.6, low * 1.3],
          [1.3, low * 0.95],
        ],
        loud: [
          [0, 0],
          [0.2, 0.7],
          [0.7, 1],
          [1.3, 0],
        ],
        mouth: [
          [
            [0, 380],
            [0.7, 560],
            [1.3, 400],
          ],
          [[0, 1150]],
          [[0, 2500]],
        ],
        breath: [[0, 0.22]],
        rough: 1,
        soft: 0.75,
      },
      rate,
      dice,
    ),
    rate,
    0.45,
  )
}
