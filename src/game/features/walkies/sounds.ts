import { openAudio } from '../../audio'

/** Made on the spot, like those in src/game/sound.ts. */
let audio: AudioContext | undefined

export function voice(
  type: OscillatorType,
  /** Pitches and when they are reached, in seconds. */
  tune: ReadonlyArray<readonly [at: number, pitch: number]>,
  after: number,
  volume: number,
  dull: number,
) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const length = tune.at(-1)![0]
  const throat = audio.createOscillator()
  throat.type = type
  throat.frequency.setValueAtTime(tune[0][1], start)
  for (const [at, pitch] of tune.slice(1))
    throat.frequency.linearRampToValueAtTime(pitch, start + at)
  const mouth = audio.createBiquadFilter()
  mouth.type = 'bandpass'
  mouth.frequency.setValueAtTime(dull * 0.7, start)
  mouth.frequency.linearRampToValueAtTime(dull * 1.3, start + length * 0.4)
  mouth.frequency.linearRampToValueAtTime(dull * 0.6, start + length)
  mouth.Q.value = 1.2
  const loudness = audio.createGain()
  loudness.gain.setValueAtTime(0.0001, start)
  loudness.gain.linearRampToValueAtTime(volume, start + length * 0.2)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  throat.connect(mouth).connect(loudness).connect(audio.destination)
  throat.start(start)
  throat.stop(start + length)
}

/** `volume` goes from 0 to 1. */
export function call(species: string, volume: number) {
  if (volume < 0.02) return
  if (species === 'cat')
    voice(
      'sawtooth',
      [
        [0, 480],
        [0.18, 760],
        [0.45, 690],
        [0.75, 420],
      ],
      0,
      volume * 0.35,
      1500,
    )
  else
    for (const after of [0, 0.32])
      voice(
        'sawtooth',
        [
          [0, 260],
          [0.05, 420],
          [0.17, 150],
        ],
        after,
        volume * 0.6,
        700,
      )
}

export const growl = () =>
  voice(
    'sawtooth',
    [
      [0, 70],
      [0.6, 92],
      [1.1, 66],
    ],
    0,
    0.35,
    260,
  )
