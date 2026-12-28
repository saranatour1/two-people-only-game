import { openAudio } from '../../audio'
import { crunch } from '../../sounds/doors'
import { play } from '../../sounds/play'
import { takeOf } from '../../sounds/recordings'
import { hum as noise } from '../sound/sounds'
import { gearFor, turnsAt } from './gears'

const ENGINE_LOOPS = {
  idle: { name: 'car-idle', turns: 44, long: 5.6116 },
  revs: { name: 'car-revs', turns: 74, long: 3.7021 },
} as const
const MARGIN = 0.12
const LOOP_BLEND = { from: 44, to: 62 }
const KEY_TURNS_AFTER_S = 0.75
const RUNS = 1.9
const CLUTCH_DOWN_S = 0.22
const SQUEALS = { from: 6, full: 13, pitch: 1250, narrow: 14 }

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
  const rubber = audio.createBiquadFilter()
  rubber.type = 'bandpass'
  rubber.frequency.value = SQUEALS.pitch
  rubber.Q.value = SQUEALS.narrow
  rubber.connect(out)
  return {
    audio,
    out: out.gain,
    muffler: muffler.frequency,
    idle,
    revs,
    tyres: noise({ audio, into: out }, 'bandpass', 620),
    squeal: noise({ audio, into: rubber }, 'bandpass', SQUEALS.pitch),
  }
}
let engine: ReturnType<typeof build> | undefined

const was = { volume: 0, speed: 0, at: 0, gear: 0, gas: 0 }
let clutch = 0
let started = 0

export function hum(speed: number, volume: number, brakes: boolean) {
  if (volume < 0.001 && was.volume < 0.001) return
  engine ??= build()
  if (!engine) return
  const { audio, out, muffler, idle, revs, tyres, squeal } = engine
  const now = audio.currentTime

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
  muffler.setTargetAtTime(900 + turns * 14 + pulls * 3200, now, 0.09)
  tyres.setTargetAtTime(0.5 * Math.min(1, speed / 14) ** 1.5, now, 0.15)
  const skids = (speed - SQUEALS.from) / (SQUEALS.full - SQUEALS.from)
  squeal.setTargetAtTime(
    brakes ? 9 * Math.min(1, Math.max(0, skids)) : 0,
    now,
    0.05,
  )

  const strong = (0.5 + 0.5 * pulls + 0.15 * share) * (now < clutch ? 0.45 : 1)
  out.cancelScheduledValues(now)
  out.setTargetAtTime(
    now < started ? 0 : volume * 0.62 * strong,
    now,
    now < clutch ? 0.03 : 0.08,
  )
  out.setTargetAtTime(0, now + 0.4, 0.1)
}

export const bump = (hard: number) =>
  play(crunch, { volume: Math.min(1, 0.2 + hard * 0.08) })
export const door = () => play('car-door', { volume: 0.6 })
export const honk = (volume = 1) => play(horn, { volume: 0.3 * volume })

const HORN = { long: 0.42, pitches: [392, 494] }
function horn(rate: number) {
  const samples = new Float32Array(Math.ceil(rate * HORN.long))
  for (let i = 0; i < samples.length; i++) {
    const at = i / rate
    const loud = Math.min(1, at / 0.012, (HORN.long - at) / 0.05)
    for (const pitch of HORN.pitches)
      for (let part = 1; part <= 6; part++)
        samples[i] +=
          (Math.sin(2 * Math.PI * pitch * part * at) * loud * 0.35) / part
  }
  return samples
}
