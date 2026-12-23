import { openAudio } from '../../audio'

/** Fists, dice and coins, made on the spot like those in game/sound.ts. */
let audio: AudioContext | undefined

function tone(
  shape: OscillatorType,
  [from, to]: readonly [number, number],
  length: number,
  volume: number,
  after = 0,
) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.type = shape
  voice.frequency.setValueAtTime(from, start)
  voice.frequency.exponentialRampToValueAtTime(to, start + length)
  loudness.gain.setValueAtTime(volume, start)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio.destination)
  voice.start(start)
  voice.stop(start + length)
}

/** A fist in a palm. */
export const thump = () => tone('sine', [170, 70], 0.13, 0.35)
export const rattle = () =>
  tone('square', [900 + Math.random() * 500, 300], 0.03, 0.05)
export const flip = () => tone('triangle', [1900, 2600], 0.5, 0.06)
export function won() {
  tone('triangle', [660, 665], 0.16, 0.12)
  tone('triangle', [880, 885], 0.4, 0.12, 0.13)
}
/** Two notes that say it all. */
export function lost() {
  tone('triangle', [330, 325], 0.2, 0.14)
  tone('triangle', [262, 180], 0.55, 0.14, 0.2)
}
