import { openAudio } from '../../audio'

let audio: AudioContext | undefined

function bell(pitch: number, after: number, length: number, volume: number) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  for (const [times, share] of [
    [1, 1],
    [2.76, 0.35],
  ] as const) {
    const voice = audio.createOscillator()
    const loudness = audio.createGain()
    voice.type = 'sine'
    voice.frequency.value = pitch * times
    loudness.gain.setValueAtTime(volume * share, start)
    loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
    voice.connect(loudness).connect(audio.destination)
    voice.start(start)
    voice.stop(start + length)
  }
}

/** For a wedding: four bells, one of them late. */
export const weddingBells = () =>
  [523, 659, 784, 659, 1047].forEach((pitch, index) =>
    bell(pitch, index * 0.28 + (index === 3 ? 0.09 : 0), 1.8, 0.1),
  )
/** For a milestone. */
export const chime = () => {
  bell(784, 0, 0.5, 0.06)
  bell(1175, 0.12, 0.9, 0.06)
}
