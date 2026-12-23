import { openAudio } from '../../audio'
import { slam } from '../../sounds/doors'
import { play } from '../../sounds/play'

/** Pillows and curtains, made on the spot like the ones in game/sound.ts. */
let audio: AudioContext | undefined

/** A burst of noise with everything above `pitch` taken out. */
function thud(pitch: number, length: number, volume: number) {
  audio ??= openAudio()
  const start = audio.currentTime
  const size = Math.ceil(audio.sampleRate * length)
  const buffer = audio.createBuffer(1, size, audio.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < size; index++)
    samples[index] = (Math.random() * 2 - 1) * (1 - index / size) ** 3
  const noise = audio.createBufferSource()
  noise.buffer = buffer
  const muffle = audio.createBiquadFilter()
  muffle.type = 'lowpass'
  muffle.frequency.value = pitch
  const loudness = audio.createGain()
  loudness.gain.value = volume
  noise.connect(muffle).connect(loudness).connect(audio.destination)
  noise.start(start)
}

export const bang = () => play(slam)
export const whump = () => thud(320, 0.18, 0.5)
export const swish = () => thud(1400, 0.35, 0.08)
