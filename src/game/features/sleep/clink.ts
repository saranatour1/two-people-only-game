import { openAudio } from '../../audio'

let audio: AudioContext | undefined

/** Bottles going into the machine, one after the other. */
export function clink(bottles: number) {
  audio ??= openAudio()
  for (let bottle = 0; bottle < Math.min(bottles, 12); bottle++) {
    const start = audio.currentTime + bottle * 0.09
    const loudness = audio.createGain()
    loudness.gain.setValueAtTime(0.06, start)
    loudness.gain.exponentialRampToValueAtTime(0.0001, start + 0.25)
    loudness.connect(audio.destination)
    // Two notes that do not quite fit sound like glass.
    for (const pitch of [2100 + (bottle % 3) * 260, 3470]) {
      const voice = audio.createOscillator()
      voice.frequency.value = pitch
      voice.connect(loudness)
      voice.start(start)
      voice.stop(start + 0.25)
    }
  }
}
