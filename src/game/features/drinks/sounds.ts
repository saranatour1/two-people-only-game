import { openAudio } from '../../audio'

let audio: AudioContext | undefined

function tone(
  after: number,
  [from, to]: [number, number],
  volume: number,
  length: number,
) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.frequency.setValueAtTime(from, start)
  voice.frequency.exponentialRampToValueAtTime(to, start + length)
  loudness.gain.setValueAtTime(0.0001, start)
  loudness.gain.exponentialRampToValueAtTime(volume, start + 0.015)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio.destination)
  voice.start(start)
  voice.stop(start + length)
}

export function gulp() {
  for (const after of [0.15, 0.55]) tone(after, [170, 330], 0.1, 0.12)
}

export function hiccup() {
  tone(0, [340, 760], 0.09, 0.09)
}
