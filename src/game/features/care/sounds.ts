import { openAudio } from '../../audio'

/** Made on the spot, like those in src/game/sound.ts. */
let audio: AudioContext | undefined

/** A phone from before they played songs. */
export function ring() {
  audio ??= openAudio()
  const { currentTime: now, destination } = audio
  for (const [start, pitch] of [
    [0, 880],
    [0.12, 1108],
    [0.24, 880],
    [0.36, 1108],
  ]) {
    const voice = audio.createOscillator()
    const loudness = audio.createGain()
    voice.type = 'triangle'
    voice.frequency.value = pitch
    loudness.gain.setValueAtTime(0.1, now + start)
    loudness.gain.exponentialRampToValueAtTime(0.0001, now + start + 0.12)
    voice.connect(loudness).connect(destination)
    voice.start(now + start)
    voice.stop(now + start + 0.12)
  }
}

let purring = 0
/** A low hum that flutters about 25 times a second, one breath long. */
export function purr() {
  audio ??= openAudio()
  const { currentTime: now, destination } = audio
  if (now < purring) return
  const seconds = 1.6
  purring = now + seconds
  const voice = audio.createOscillator()
  voice.type = 'sawtooth'
  voice.frequency.value = 52
  const dull = audio.createBiquadFilter()
  dull.type = 'lowpass'
  dull.frequency.value = 170
  const flutter = audio.createOscillator()
  flutter.frequency.value = 25
  const depth = audio.createGain()
  depth.gain.value = 0.5
  const fluttering = audio.createGain()
  fluttering.gain.value = 0.5
  flutter.connect(depth).connect(fluttering.gain)
  const loudness = audio.createGain()
  loudness.gain.setValueAtTime(0.0001, now)
  loudness.gain.linearRampToValueAtTime(0.3, now + 0.4)
  loudness.gain.linearRampToValueAtTime(0.0001, now + seconds)
  voice.connect(dull).connect(fluttering).connect(loudness).connect(destination)
  for (const one of [voice, flutter]) {
    one.start(now)
    one.stop(now + seconds)
  }
}
