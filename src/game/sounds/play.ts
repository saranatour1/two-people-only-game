import { openAudio } from '../audio'
import type { Dice } from './shape'

type Make = (rate: number, dice: Dice) => Float32Array

/** How many versions of a sound there are, so that it does not repeat itself. */
const TAKES = 4
const takes = new Map<Make, Array<AudioBuffer>>()

function takeOf(audio: AudioContext, make: Make) {
  const made = takes.get(make) ?? []
  takes.set(make, made)
  if (made.length < TAKES) {
    const samples = make(audio.sampleRate, Math.random)
    const buffer = audio.createBuffer(1, samples.length, audio.sampleRate)
    buffer.getChannelData(0).set(samples)
    made.push(buffer)
    return buffer
  }
  return made[Math.floor(Math.random() * made.length)]
}

/** Plays a sound from this folder. `volume` is 1 for right next to you. */
export function play(make: Make, volume = 1, after = 0) {
  const audio = openAudio()
  const source = audio.createBufferSource()
  source.buffer = takeOf(audio, make)
  source.playbackRate.value = 0.97 + Math.random() * 0.06
  const loudness = audio.createGain()
  loudness.gain.value = volume
  source.connect(loudness).connect(audio.destination)
  source.start(audio.currentTime + after)
}
