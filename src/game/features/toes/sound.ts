import { openAudio } from '../../audio'

/** Made on the spot, like those in src/game/sound.ts. */
let audio: AudioContext | undefined

/** Wood against bone, and then the sound that everybody knows. */
export function ow() {
  audio ??= openAudio()
  const { currentTime: now, destination } = audio
  const thud = audio.createOscillator()
  const weight = audio.createGain()
  thud.frequency.setValueAtTime(170, now)
  thud.frequency.exponentialRampToValueAtTime(55, now + 0.12)
  weight.gain.setValueAtTime(0.45, now)
  weight.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
  thud.connect(weight).connect(destination)
  thud.start(now)
  thud.stop(now + 0.2)

  // "Ow": a voice that starts open and closes, while it falls.
  const start = now + 0.16
  const voice = audio.createOscillator()
  voice.type = 'sawtooth'
  voice.frequency.setValueAtTime(300, start)
  voice.frequency.linearRampToValueAtTime(430, start + 0.08)
  voice.frequency.exponentialRampToValueAtTime(190, start + 0.55)
  const mouth = audio.createBiquadFilter()
  mouth.type = 'bandpass'
  mouth.Q.value = 2.5
  mouth.frequency.setValueAtTime(950, start)
  mouth.frequency.exponentialRampToValueAtTime(380, start + 0.5)
  const loudness = audio.createGain()
  loudness.gain.setValueAtTime(0.0001, start)
  loudness.gain.linearRampToValueAtTime(0.22, start + 0.06)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + 0.6)
  voice.connect(mouth).connect(loudness).connect(destination)
  voice.start(start)
  voice.stop(start + 0.6)
}
