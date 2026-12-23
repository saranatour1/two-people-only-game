import { openAudio } from '../../audio'

let audio: AudioContext | undefined

function tone(pitch: number, after: number, length: number) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.type = 'square'
  voice.frequency.value = pitch
  loudness.gain.setValueAtTime(0.03, start)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio.destination)
  voice.start(start)
  voice.stop(start + length)
}

/** The scanner. */
export const beep = () => tone(1180, 0, 0.12)
/** A few beeps, then the drawer. */
export function till() {
  for (const after of [0, 0.18, 0.36]) tone(1180, after, 0.1)
  tone(1760, 0.62, 0.35)
}
