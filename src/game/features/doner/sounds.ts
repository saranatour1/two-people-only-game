import { openAudio } from '../../audio'

/** Made on the spot, like those in src/game/sound.ts. */
let audio: AudioContext | undefined
let hiss: AudioBuffer | undefined

function noise(
  length: number,
  {
    after = 0,
    pitch,
    volume,
  }: { after?: number; pitch: number; volume: number },
) {
  audio ??= openAudio()
  if (!hiss) {
    hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const samples = hiss.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  const start = audio.currentTime + after
  const voice = audio.createBufferSource()
  const tone = audio.createBiquadFilter()
  const loudness = audio.createGain()
  voice.buffer = hiss
  voice.loop = true
  tone.type = 'bandpass'
  tone.frequency.value = pitch
  loudness.gain.setValueAtTime(0.0001, start)
  loudness.gain.exponentialRampToValueAtTime(volume, start + 0.02)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(tone).connect(loudness).connect(audio.destination)
  voice.start(start, Math.random() * 0.5)
  voice.stop(start + length)
}

/** The long knife goes down the spit, five times. */
export function carve() {
  noise(3, { pitch: 5200, volume: 0.025 })
  for (let cut = 0; cut < 5; cut++)
    noise(0.32, { after: 0.2 + cut * 0.5, pitch: 2600, volume: 0.07 })
}

export function munch() {
  for (const after of [0, 0.13, 0.3])
    noise(0.09, { after, pitch: 1500, volume: 0.12 })
}
