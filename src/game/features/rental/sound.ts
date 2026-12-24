import type { Kind } from '../../../../convex/lib/rental'
import { openAudio } from '../../audio'
import { play } from '../../sounds/play'
import { takeOf } from '../../sounds/recordings'
import type { Recording } from '../../sounds/recordings'
import { crunch } from '../../sounds/doors'
import { hum as noise } from '../sound/sounds'

/** Both loops repeat after `long` seconds, with a little more on each side. */
const LOOP_MARGIN_S = 0.12
const LOOPS = {
  motor: { name: 'scooter-motor', long: 3 },
  /** The clicking of a back wheel that turns while nobody pedals. */
  clicks: { name: 'freewheel', long: 2.5 },
} satisfies Record<string, { name: Recording; long: number }>
/** Metres a second at which each was recorded, more or less. */
const RECORDED_SPEEDS = { motor: 5.5, clicks: 4.5 }

function build() {
  const audio = openAudio()
  const out = audio.createGain()
  out.gain.value = 0
  out.connect(audio.destination)
  const loop = ({ name, long }: (typeof LOOPS)[keyof typeof LOOPS]) => {
    const buffer = takeOf(name)
    if (!buffer) return null
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = LOOP_MARGIN_S
    source.loopEnd = LOOP_MARGIN_S + long
    const filter = audio.createBiquadFilter()
    filter.type = 'lowpass'
    const loudness = audio.createGain()
    loudness.gain.value = 0
    source.connect(filter).connect(loudness).connect(out)
    return {
      source,
      rate: source.playbackRate,
      bright: filter.frequency,
      loudness: loudness.gain,
    }
  }
  const motor = loop(LOOPS.motor)
  const clicks = loop(LOOPS.clicks)
  if (!motor || !clicks) return null
  for (const { source } of [motor, clicks]) source.start()
  return {
    audio,
    out: out.gain,
    motor,
    clicks,
    tyres: noise({ audio, into: out }, 'bandpass', 900),
  }
}
/** One for each rider that can be heard. */
const engines = new Map<string, NonNullable<ReturnType<typeof build>>>()

/**
 * What somebody on wheels sounds like: `speed` in metres a second, `push` how
 * much it changes, `pedals` and `volume` from 0 to 1. Call it on every frame. It
 * goes quiet by itself when the calls stop.
 */
export function whirr(
  who: string,
  kind: Kind,
  {
    speed,
    push,
    pedals,
    rough,
    volume,
  }: {
    speed: number
    push: number
    pedals: number
    rough: number
    volume: number
  },
) {
  let engine = engines.get(who)
  if (!engine) {
    if (volume < 0.01) return
    const made = build()
    if (!made) return
    engines.set(who, made)
    engine = made
  }
  const { audio, out, motor, clicks, tyres } = engine
  const now = audio.currentTime
  const isBike = kind === 'e-bike'
  const fast = Math.abs(speed)
  const turns = Math.min(1, fast / 1.2)
  // It works hardest while they get up to speed, and helps less after that.
  const works = Math.min(1, Math.max(0, 0.35 + push * 0.3))
  const pitch = Math.min(1.7, Math.max(0.35, fast / RECORDED_SPEEDS.motor))
  motor.rate.setTargetAtTime(isBike ? pitch * 0.72 : pitch, now, 0.06)
  motor.bright.setTargetAtTime(
    (isBike ? 900 : 1700) + works * (isBike ? 1500 : 4200),
    now,
    0.1,
  )
  motor.loudness.setTargetAtTime(
    turns *
      (isBike
        ? 0.3 * pedals * (0.6 + works * 0.6)
        : 0.38 * (0.6 + works * 0.6)),
    now,
    0.08,
  )
  clicks.rate.setTargetAtTime(
    Math.min(2.2, Math.max(0.3, fast / RECORDED_SPEEDS.clicks)),
    now,
    0.05,
  )
  clicks.bright.setTargetAtTime(9_000, now, 0.1)
  clicks.loudness.setTargetAtTime(
    isBike ? turns * (1 - pedals) * 0.36 : 0,
    now,
    0.04,
  )
  tyres.setTargetAtTime(
    0.3 * Math.min(1, fast / 9) ** 1.4 * (0.5 + rough),
    now,
    0.15,
  )
  out.cancelScheduledValues(now)
  out.setTargetAtTime(volume, now, 0.06)
  out.setTargetAtTime(0, now + 0.4, 0.1)
}

/** For somebody in the way. */
export const ring = () => play('bike-bell', { volume: 0.26 })
/** The lock opens and the stand goes up. */
export function unlocked(volume = 1) {
  play(beeps, { volume: 0.22 * volume })
  play('kickstand-up', { volume: 0.5 * volume, after: 0.45 })
}
export function handedBack(volume = 1) {
  play('kickstand-down', { volume: 0.5 * volume })
  play(beeps, { volume: 0.16 * volume, after: 0.55, speed: 0.8 })
}
/** Into a wall. `hard` is the speed it happened at. */
export const bump = (hard: number) =>
  play(crunch, { volume: Math.min(0.7, 0.1 + hard * 0.06) })

/** Two short notes, the second one higher. */
function beeps(rate: number) {
  const samples = new Float32Array(Math.ceil(rate * 0.3))
  for (const [from, pitch] of [
    [0, 1318],
    [0.12, 1760],
  ])
    for (let i = 0; i < rate * 0.16; i++) {
      const at = i / rate
      const loud = Math.min(1, at / 0.004) * Math.exp(-at * 26)
      const wave =
        Math.sin(at * pitch * Math.PI * 2) +
        0.25 * Math.sin(at * pitch * Math.PI * 4)
      const index = Math.floor(from * rate) + i
      if (index < samples.length) samples[index] += wave * loud * 0.7
    }
  return samples
}
