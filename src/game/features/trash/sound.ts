import { openAudio } from '../../audio'

/** Made on the spot, like those in src/game/sound.ts. */
let audio: AudioContext | undefined

/** The lid falls shut, and then you know. */
export function lid(right: boolean) {
  audio ??= openAudio()
  const { currentTime: now, destination } = audio
  const notes = right
    ? ([
        [0, 150, 'sine'],
        [0.14, 660, 'triangle'],
        [0.24, 880, 'triangle'],
      ] as const)
    : ([
        [0, 150, 'sine'],
        [0.16, 196, 'square'],
        [0.34, 147, 'square'],
      ] as const)
  for (const [after, pitch, type] of notes) {
    const voice = audio.createOscillator()
    const loudness = audio.createGain()
    voice.type = type
    voice.frequency.value = pitch
    loudness.gain.setValueAtTime(type === 'square' ? 0.03 : 0.12, now + after)
    loudness.gain.exponentialRampToValueAtTime(0.0001, now + after + 0.2)
    voice.connect(loudness).connect(destination)
    voice.start(now + after)
    voice.stop(now + after + 0.2)
  }
}
