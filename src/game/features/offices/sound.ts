import { openAudio } from '../../audio'

let audio: AudioContext | undefined

/** Two notes that wake up everyone in a waiting room. */
export function gong() {
  audio ??= openAudio()
  for (const [pitch, after] of [
    [784, 0],
    [587, 0.3],
  ]) {
    const start = audio.currentTime + after
    const voice = audio.createOscillator()
    const loudness = audio.createGain()
    voice.frequency.value = pitch
    loudness.gain.setValueAtTime(0.1, start)
    loudness.gain.exponentialRampToValueAtTime(0.0001, start + 0.8)
    voice.connect(loudness).connect(audio.destination)
    voice.start(start)
    voice.stop(start + 0.8)
  }
}
