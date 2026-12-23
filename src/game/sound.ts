import { openAudio } from './audio'

/** Two small sounds, made on the spot. Browsers allow them after the first key press. */
let audio: AudioContext | undefined

function tone(pitch: number, after: number, length: number, volume: number) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.frequency.value = pitch
  loudness.gain.setValueAtTime(volume, start)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio.destination)
  voice.start(start)
  voice.stop(start + length)
}

export function doorbell() {
  tone(660, 0, 0.7, 0.12)
  tone(520, 0.35, 0.9, 0.12)
}

export function knock() {
  for (const after of [0, 0.16, 0.32]) tone(130, after, 0.1, 0.3)
}

/** Something wants you, but not badly. */
export const ding = () => tone(880, 0, 0.5, 0.07)
