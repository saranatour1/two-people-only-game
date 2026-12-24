import { openAudio } from './audio'
import { dingDong, knocking } from './sounds/doors'
import { play } from './sounds/play'
import { areJoined } from './world/levels'
import type { Place } from './world/levels'

/** Made on the spot. Browsers allow them after the first key press. */
let audio: AudioContext | undefined

export function tone(
  pitch: number,
  after: number,
  length: number,
  volume: number,
) {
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

export const doorbell = () => play(dingDong)
export const knock = () => play(knocking)

/** Something wants you, but not badly. */
export const ding = () => tone(880, 0, 0.5, 0.07)

/** The door between two places, if there is one. */
export function throughDoor(from: Place, to: Place) {
  // The supermarket's doors slide by themselves, and are heard when they do.
  if (from === to || areJoined(from, to) || [from, to].includes('store')) return
  play('door')
}
