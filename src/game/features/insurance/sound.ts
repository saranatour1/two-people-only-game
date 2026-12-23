import { openAudio } from '../../audio'

let audio: AudioContext | undefined

/** A burst of noise, for everything that clacks. */
function clack(after: number, pitch: number, length: number, volume: number) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const noise = audio.createBuffer(
    1,
    Math.ceil(audio.sampleRate * length),
    audio.sampleRate,
  )
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++)
    samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3
  const source = audio.createBufferSource()
  const tone = audio.createBiquadFilter()
  const loudness = audio.createGain()
  source.buffer = noise
  tone.type = 'bandpass'
  tone.frequency.value = pitch
  loudness.gain.value = volume
  source.connect(tone).connect(loudness).connect(audio.destination)
  source.start(start)
}

/** Three photos in a row. */
export function shutter() {
  for (const after of [0, 0.32, 0.64]) {
    clack(after, 3200, 0.04, 0.5)
    clack(after + 0.07, 1900, 0.05, 0.4)
  }
}

/** The flap of the mailbox, out on the landing. */
export function flap() {
  clack(0, 700, 0.09, 0.6)
  clack(0.16, 520, 0.12, 0.8)
}
