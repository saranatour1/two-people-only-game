import { openAudio } from '../../audio'
import { voice } from '../walkies/sounds'

/** Made on the spot, like those in src/game/sound.ts. */
let audio: AudioContext | undefined

function hiss(
  pitch: number,
  sharp: number,
  length: number,
  /** How loud it is, evenly spread over its length. */
  steps: ReadonlyArray<number>,
) {
  audio ??= openAudio()
  const size = Math.ceil(audio.sampleRate * length)
  const buffer = audio.createBuffer(1, size, audio.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < size; index++)
    samples[index] = Math.random() * 2 - 1
  const source = audio.createBufferSource()
  source.buffer = buffer
  const start = audio.currentTime
  const band = audio.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = pitch
  band.Q.value = sharp
  const loudness = audio.createGain()
  loudness.gain.setValueAtTime(0.0001, start)
  steps.forEach((volume, index) =>
    loudness.gain.linearRampToValueAtTime(
      volume,
      start + (length * (index + 1)) / steps.length,
    ),
  )
  source.connect(band).connect(loudness).connect(audio.destination)
  source.start(start)
}

export const shower = () => hiss(3200, 0.5, 0.8, [0.09, 0.1, 0.09, 0])
export const lather = () => hiss(900, 2.5, 0.5, [0.1, 0.03, 0.12, 0.02, 0])
export const rubDry = () => hiss(420, 1, 0.5, [0.22, 0.05, 0.22, 0])
export const splash = () => hiss(700, 0.6, 0.9, [0.5, 0.25, 0.14, 0.05, 0])
/** Water coming off a coat, from side to side. */
export const shakeOff = () =>
  hiss(1500, 0.7, 1.2, [0.02, 0.2, 0.03, 0.24, 0.03, 0.22, 0.03, 0.12, 0])
export const slash = () => hiss(2600, 1.4, 0.22, [0.5, 0.12, 0.35, 0])

/** No, no, no, no. A cat goes up and stays up, and a dog keeps repeating it. */
export function protest(species: string, volume: number) {
  if (species === 'cat') {
    const high = 620 + Math.random() * 160
    voice(
      'sawtooth',
      [
        [0, high * 0.7],
        [0.12, high * 1.35],
        [0.2, high * 1.25],
        [0.28, high * 1.42],
        [0.36, high * 1.2],
        [0.6, high * 0.75],
      ],
      0,
      volume * 0.4,
      1700,
    )
  } else
    for (const after of [0, 0.24, 0.48])
      voice(
        'sawtooth',
        [
          [0, 340],
          [0.04, 620],
          [0.14, 240],
        ],
        after,
        volume * 0.5,
        1000,
      )
}
