import { openAudio } from '../../audio'
import { crunch } from '../../sounds/doors'
import { play } from '../../sounds/play'
import { takeOf } from '../../sounds/recordings'
import { hum as noise } from '../sound/sounds'
import { gearFor, turnsAt } from './gears'

/**
 * Two loops of a real engine, one at rest and one with gas. `turns` is how often
 * it fires a second in the recording, and `long` how many seconds until it
 * repeats. A little of the loop is on both sides of it, for the MP3.
 */
const ENGINE_LOOPS = {
  idle: { name: 'car-idle', turns: 44, long: 5.6116 },
  revs: { name: 'car-revs', turns: 74, long: 3.7021 },
} as const
const MARGIN = 0.12
/** Between these, one loop takes over from the other. */
const LOOP_BLEND = { from: 44, to: 62 }
/** Seconds after the door until the key turns, and until the engine runs. */
const KEY_TURNS_AFTER_S = 0.75
const RUNS = 1.9
/** Seconds that the clutch is down between two gears. */
const CLUTCH_DOWN_S = 0.22

function build() {
  const audio = openAudio()
  const out = audio.createGain()
  out.gain.value = 0
  const muffler = audio.createBiquadFilter()
  muffler.type = 'lowpass'
  muffler.connect(out).connect(audio.destination)
  const loop = ({
    name,
    long,
  }: (typeof ENGINE_LOOPS)[keyof typeof ENGINE_LOOPS]) => {
    const buffer = takeOf(name)
    if (!buffer) return null
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = MARGIN
    source.loopEnd = MARGIN + long
    const loudness = audio.createGain()
    loudness.gain.value = 0
    source.connect(loudness).connect(muffler)
    return { source, rate: source.playbackRate, loudness: loudness.gain }
  }
  const idle = loop(ENGINE_LOOPS.idle)
  const revs = loop(ENGINE_LOOPS.revs)
  if (!idle || !revs) return null
  for (const { source } of [idle, revs]) source.start()
  return {
    audio,
    out: out.gain,
    muffler: muffler.frequency,
    idle,
    revs,
    /** Four tyres on asphalt. */
    tyres: noise({ audio, into: out }, 'bandpass', 620),
  }
}
let engine: ReturnType<typeof build> | undefined

/** How it was a moment ago. `gas` goes from -1 for braking to 1. */
const was = { volume: 0, speed: 0, at: 0, gear: 0, gas: 0 }
/** When the clutch comes up again, and when the engine has started. */
let clutch = 0
let started = 0

/**
 * The engine at a speed in metres a second, `volume` from 0 to 1. Call it on
 * every frame: it goes quiet by itself when the calls stop, as they do in a tab
 * that nobody looks at. It starts when there is something to hear, and stops
 * when somebody gets out.
 */
export function hum(speed: number, volume: number) {
  if (volume < 0.001 && was.volume < 0.001) return
  engine ??= build()
  if (!engine) return
  const { audio, out, muffler, idle, revs, tyres } = engine
  const now = audio.currentTime

  // Whoever drives into earshot has had it running all along, and so quietly.
  if (was.volume === 0 && volume > 0.3 && speed < 0.5) {
    play('car-start', { volume: volume * 0.55, after: KEY_TURNS_AFTER_S })
    started = now + RUNS
  }
  if (volume === 0 && was.volume > 0.02) {
    play('car-stop', { volume: was.volume * 0.42 })
    started = 0
  }
  was.volume = volume
  if (speed > 0.5) started = Math.min(started, now)

  const passed = Math.min(0.2, now - was.at)
  if (passed > 0) {
    // About 4 metres a second, each second, is all it has.
    const gas = Math.max(-1, Math.min(1, (speed - was.speed) / passed / 3.5))
    was.gas += (gas - was.gas) * (1 - Math.exp(-6 * passed))
    was.speed = speed
    was.at = now
  }
  const gear = gearFor(speed, was.gear)
  if (gear !== was.gear) clutch = now + CLUTCH_DOWN_S
  was.gear = gear

  const pulls = Math.max(0, was.gas)
  const turns = turnsAt(speed, gear) + pulls * 5
  const share = Math.min(
    1,
    Math.max(0, (turns - LOOP_BLEND.from) / (LOOP_BLEND.to - LOOP_BLEND.from)),
  )
  idle.rate.setTargetAtTime(turns / ENGINE_LOOPS.idle.turns, now, 0.07)
  revs.rate.setTargetAtTime(turns / ENGINE_LOOPS.revs.turns, now, 0.07)
  idle.loudness.setTargetAtTime(Math.cos((share * Math.PI) / 2), now, 0.07)
  revs.loudness.setTargetAtTime(Math.sin((share * Math.PI) / 2), now, 0.07)
  // It opens up under gas, and only mumbles while the car rolls.
  muffler.setTargetAtTime(900 + turns * 14 + pulls * 3200, now, 0.09)
  tyres.setTargetAtTime(0.5 * Math.min(1, speed / 14) ** 1.5, now, 0.15)

  const strong = (0.5 + 0.5 * pulls + 0.15 * share) * (now < clutch ? 0.45 : 1)
  out.cancelScheduledValues(now)
  out.setTargetAtTime(
    now < started ? 0 : volume * 0.62 * strong,
    now,
    now < clutch ? 0.03 : 0.08,
  )
  out.setTargetAtTime(0, now + 0.4, 0.1)
}

/** Meeting a wall. `hard` is the speed it happened at. */
export const bump = (hard: number) =>
  play(crunch, { volume: Math.min(1, 0.2 + hard * 0.08) })
/** A door that opens and falls shut. */
export const door = () => play('car-door', { volume: 0.6 })
