import { openAudio } from '../../audio'
import { play } from '../../sounds/play'
import { PURR_SECONDS } from '../../sounds/recordings'

/** Made on the spot, like those in src/game/sound.ts. */
let audio: AudioContext | undefined

/** A phone from before they played songs. */
export function ring() {
  audio ??= openAudio()
  const { currentTime: now, destination } = audio
  for (const [start, pitch] of [
    [0, 880],
    [0.12, 1108],
    [0.24, 880],
    [0.36, 1108],
  ]) {
    const voice = audio.createOscillator()
    const loudness = audio.createGain()
    voice.type = 'triangle'
    voice.frequency.value = pitch
    loudness.gain.setValueAtTime(0.1, now + start)
    loudness.gain.exponentialRampToValueAtTime(0.0001, now + start + 0.12)
    voice.connect(loudness).connect(destination)
    voice.start(now + start)
    voice.stop(now + start + 0.12)
  }
}

let purring = 0
/** Three breaths of a happy cat. One stroke after the other does not double it. */
export function purr() {
  const { currentTime: now } = openAudio()
  if (now < purring) return
  purring = now + PURR_SECONDS
  play('purr')
}
