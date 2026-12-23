import { openAudio } from '../../audio'
import { carDoor } from '../../sounds/doors'
import { play } from '../../sounds/play'

let audio: AudioContext | undefined

/** Two strokes of an old engine, and a filter that opens with the speed. */
function build() {
  audio ??= openAudio()
  const loudness = audio.createGain()
  loudness.gain.value = 0
  const muffler = audio.createBiquadFilter()
  muffler.type = 'lowpass'
  const voices = [1, 1.51].map((times) => {
    const voice = audio!.createOscillator()
    voice.type = 'sawtooth'
    voice.connect(muffler)
    voice.start()
    return { voice, times }
  })
  muffler.connect(loudness).connect(audio.destination)
  return { audio, loudness, muffler, voices }
}
let engine: ReturnType<typeof build> | undefined

/**
 * The engine at a speed in metres a second, `volume` from 0 to 1. Call it on
 * every frame: it goes quiet by itself when the calls stop, as they do in a tab
 * that nobody looks at.
 */
export function hum(speed: number, volume: number) {
  if (!engine && volume < 0.01) return
  engine ??= build()
  const { audio, loudness, muffler, voices } = engine
  const now = audio.currentTime
  // It changes gear on the way up.
  const gear = [5, 9.5, Infinity].findIndex((top) => speed < top)
  const pitch = 44 + (speed * 9) / (gear + 1) + gear * 6
  for (const { voice, times } of voices)
    voice.frequency.setTargetAtTime(pitch * times, now, 0.08)
  muffler.frequency.setTargetAtTime(180 + speed * 28, now, 0.1)
  loudness.gain.cancelScheduledValues(now)
  loudness.gain.setTargetAtTime(volume * 0.07, now, 0.08)
  loudness.gain.setTargetAtTime(0, now + 0.4, 0.1)
}

function tone(pitch: number, length: number, volume: number) {
  audio ??= openAudio()
  const start = audio.currentTime
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.frequency.value = pitch
  loudness.gain.setValueAtTime(volume, start)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio.destination)
  voice.start(start)
  voice.stop(start + length)
}

/** Meeting a wall. `hard` is the speed it happened at. */
export function bump(hard: number) {
  const volume = Math.min(0.5, 0.08 + hard * 0.04)
  tone(68, 0.22, volume)
  tone(155, 0.09, volume * 0.5)
}
/** A door falling shut. */
export const door = () => play(carDoor)
