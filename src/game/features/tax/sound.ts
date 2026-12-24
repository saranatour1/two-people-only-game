import { openAudio } from '../../audio'

let audio: AudioContext | undefined

function thud(pitch: number, length: number, volume: number, after = 0) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const frames = Math.ceil(audio.sampleRate * length)
  const noise = audio.createBuffer(1, frames, audio.sampleRate)
  const samples = noise.getChannelData(0)
  for (let index = 0; index < frames; index++)
    samples[index] = (Math.random() * 2 - 1) * (1 - index / frames) ** 3
  const source = audio.createBufferSource()
  source.buffer = noise
  const filter = audio.createBiquadFilter()
  filter.type = pitch > 1_000 ? 'bandpass' : 'lowpass'
  filter.frequency.value = pitch
  const loudness = audio.createGain()
  loudness.gain.value = volume
  source.connect(filter).connect(loudness).connect(audio.destination)
  source.start(start)
}

export const stamp = () => {
  thud(260, 0.16, 0.9)
  thud(210, 0.2, 1, 0.26)
}
export const rustle = () => thud(3_200, 0.14, 0.12)
export const flap = () => {
  thud(1_500, 0.09, 0.3)
  thud(420, 0.18, 0.7, 0.13)
}
