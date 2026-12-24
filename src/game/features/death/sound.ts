import { openAudio } from '../../audio'

let audio: AudioContext | undefined

function tone(
  pitch: number,
  after: number,
  length: number,
  volume: number,
  type: OscillatorType = 'sine',
) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.type = type
  voice.frequency.value = pitch
  loudness.gain.setValueAtTime(volume, start)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio.destination)
  voice.start(start)
  voice.stop(start + length)
}

/** The three notes before an announcement nobody understands. */
export function announcement(volume: number) {
  for (const [index, pitch] of [784, 659, 523].entries())
    tone(pitch, index * 0.35, 0.9, 0.1 * volume)
}

export function horn(volume: number) {
  tone(370, 0, 0.9, 0.12 * volume, 'sawtooth')
  tone(311, 0, 0.9, 0.12 * volume, 'sawtooth')
}

/** What an ambulance sounds like in Germany: two notes, over and over. */
export function siren(seconds: number) {
  const NOTE = 0.45
  for (let index = 0; index * NOTE < seconds; index++)
    tone(
      index % 2 ? 585 : 440,
      index * NOTE,
      NOTE * 1.1,
      // It comes closer.
      0.012 + 0.03 * ((index * NOTE) / seconds),
      'square',
    )
}

export const heartbeat = () => tone(880, 0, 0.12, 0.05)

export function thud() {
  tone(70, 0, 0.25, 0.6)
  tone(48, 0.03, 0.3, 0.5)
}
