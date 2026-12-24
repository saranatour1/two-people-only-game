import { openAudio } from '../audio'
import { takeOf } from './recordings'
import type { Recording } from './recordings'
import type { Dice } from './shape'

type Make = (rate: number, dice: Dice) => Float32Array

const VERSIONS_PER_SOUND = 4
const versions = new Map<Make, Array<AudioBuffer>>()

function versionOf(audio: AudioContext, make: Make) {
  const made = versions.get(make) ?? []
  versions.set(make, made)
  if (made.length < VERSIONS_PER_SOUND) {
    const samples = make(audio.sampleRate, Math.random)
    const buffer = audio.createBuffer(1, samples.length, audio.sampleRate)
    buffer.getChannelData(0).set(samples)
    made.push(buffer)
    return buffer
  }
  return made[Math.floor(Math.random() * made.length)]
}

export function play(
  sound: Recording | Make,
  {
    volume = 1,
    after = 0,
    speed = 1,
  }: {
    volume?: number
    after?: number
    speed?: number
  } = {},
) {
  const audio = openAudio()
  const buffer =
    typeof sound === 'string' ? takeOf(sound) : versionOf(audio, sound)
  if (!buffer) return
  const source = audio.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = speed * (0.97 + Math.random() * 0.06)
  const loudness = audio.createGain()
  loudness.gain.value = volume
  source.connect(loudness).connect(audio.destination)
  source.start(audio.currentTime + after)
}
