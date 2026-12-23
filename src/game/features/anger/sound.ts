import { openAudio } from '../../audio'

/** Doors, pillows and curtains, made on the spot like the ones in game/sound.ts. */
let audio: AudioContext | undefined

/** A burst of noise with everything above `pitch` taken out. */
function thud(pitch: number, length: number, volume: number, after = 0) {
  audio ??= openAudio()
  const start = audio.currentTime + after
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

export function bang() {
  thud(260, 0.5, 1.1)
  thud(1800, 0.09, 0.35)
  // The glasses in the cupboard.
  thud(6000, 0.05, 0.05, 0.12)
}
export const whump = () => thud(320, 0.18, 0.5)
export const swish = () => thud(1400, 0.35, 0.08)
