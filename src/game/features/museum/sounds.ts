import { openAudio } from '../../audio'

let audio: AudioContext | undefined

function tone(
  pitch: number,
  after: number,
  length: number,
  {
    volume = 0.05,
    type = 'triangle',
    to = pitch,
    into,
  }: {
    volume?: number
    type?: OscillatorType
    to?: number
    into?: AudioNode
  } = {},
) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.type = type
  voice.frequency.setValueAtTime(pitch, start)
  voice.frequency.exponentialRampToValueAtTime(to, start + length)
  loudness.gain.setValueAtTime(volume, start)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(into ?? audio.destination)
  voice.start(start)
  voice.stop(start + length)
}

/** The die on the boards. */
export function clack() {
  for (const [index, after] of [0, 0.34, 0.6, 0.78].entries())
    tone(210 - index * 22, after, 0.06, { volume: 0.12 - index * 0.02 })
}
/** One field further, and a little higher each time. */
export const hop = (field: number) =>
  tone(360 + field * 45, 0, 0.08, { volume: 0.07 })
/** Somebody has to start over. */
export function boing() {
  tone(180, 0, 0.35, { to: 620, volume: 0.09, type: 'sine' })
  tone(640, 0.35, 0.35, { to: 150, volume: 0.07, type: 'sine' })
}
export function fanfare() {
  for (const [index, pitch] of [523, 659, 784, 1047].entries())
    tone(pitch, index * 0.13, index === 3 ? 0.6 : 0.16, { volume: 0.06 })
}
/** Wood on wood, when the string is pulled. */
export function rattle() {
  for (let index = 0; index < 7; index++)
    tone(520 - index * 25, index * 0.13, 0.05, { volume: 0.08 })
}
export function whistle() {
  for (const after of [0, 0.42]) {
    tone(880, after, after ? 0.7 : 0.28, { volume: 0.03, type: 'sine' })
    tone(1108, after, after ? 0.7 : 0.28, { volume: 0.03, type: 'sine' })
  }
}

/** "O du lieber Augustin", which is older than the carousel. Beats and pitches. */
const AUGUSTIN = [
  [1.5, 784],
  [0.5, 880],
  [0.5, 784],
  [0.5, 698],
  [1, 659],
  [1, 523],
  [1, 523],
  [1, 587],
  [1, 392],
  [1, 392],
  [1, 659],
  [1, 523],
  [1, 523],
] as const
const BEAT = 0.42
/**
 * Plays it through a few times, slower and slower as the spring runs down.
 * Returns what shuts it up.
 */
export function musicBox(seconds: number) {
  audio ??= openAudio()
  const into = audio.createGain()
  into.connect(audio.destination)
  let at = 0.1
  for (let note = 0; at < seconds - 1; note++) {
    const [beats, pitch] = AUGUSTIN[note % AUGUSTIN.length]
    const slow = 1 + (at / seconds) ** 3 * 0.9
    tone(pitch * 2, at, 0.7, { volume: 0.022, type: 'sine', into })
    tone(pitch * 4, at, 0.3, { volume: 0.006, type: 'sine', into })
    at += beats * BEAT * slow
  }
  return () => into.disconnect()
}
export function chalk() {
  for (let index = 0; index < 6; index++)
    tone(1500 + (index % 2) * 500, index * 0.11, 0.05, { volume: 0.012 })
}
