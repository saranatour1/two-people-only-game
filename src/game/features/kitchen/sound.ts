import type { StoreId } from './places'
import { openAudio } from '../../audio'

/** Made on the spot, like those in src/game/sound.ts. */
let audio: AudioContext | undefined
let hiss: AudioBuffer | undefined

function thud(after: number, pitch: number, volume: number, length: number) {
  const start = audio!.currentTime + after
  const voice = audio!.createOscillator()
  const loudness = audio!.createGain()
  voice.frequency.setValueAtTime(pitch, start)
  voice.frequency.exponentialRampToValueAtTime(pitch * 0.55, start + length)
  loudness.gain.setValueAtTime(volume, start)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio!.destination)
  voice.start(start)
  voice.stop(start + length)
}

function brush(after: number, pitch: number, volume: number, length: number) {
  if (!hiss) {
    hiss = audio!.createBuffer(1, audio!.sampleRate, audio!.sampleRate)
    const samples = hiss.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  const start = audio!.currentTime + after
  const voice = audio!.createBufferSource()
  const tone = audio!.createBiquadFilter()
  const loudness = audio!.createGain()
  voice.buffer = hiss
  tone.type = 'bandpass'
  tone.frequency.value = pitch
  loudness.gain.setValueAtTime(0.0001, start)
  loudness.gain.exponentialRampToValueAtTime(volume, start + length * 0.3)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(tone).connect(loudness).connect(audio!.destination)
  voice.start(start, Math.random() * 0.3)
  voice.stop(start + length)
}

/** A fridge lets go of its seal with a smack. A cupboard only knocks. */
export function creak(store: StoreId, opens: boolean) {
  audio ??= openAudio()
  if (store === 'fridge') {
    if (opens) brush(0, 900, 0.07, 0.16)
    thud(opens ? 0.02 : 0.22, 95, 0.14, 0.16)
  } else thud(opens ? 0 : 0.2, 210, 0.07, 0.09)
}

/** China, steel or cardboard on wood. */
export function putDown(id: string) {
  audio ??= openAudio()
  if (id === 'plates') {
    thud(0, 1300, 0.05, 0.14)
    thud(0.07, 1520, 0.04, 0.12)
  } else if (id === 'glasses') {
    thud(0, 2500, 0.04, 0.2)
    thud(0.1, 2750, 0.035, 0.2)
  } else if (id === 'cutlery') {
    for (const [index, after] of [0, 0.05, 0.12, 0.17].entries())
      thud(after, 3100 + index * 240, 0.025, 0.09)
  } else thud(0, 170, 0.08, 0.1)
}

/** Something in hot butter. */
export function sizzle(volume: number) {
  audio ??= openAudio()
  brush(0, 5200, volume, 1.5)
  brush(0.3 + Math.random() * 0.6, 3400, volume * 0.8, 0.12)
}

/** The smoke alarm. */
export function scream() {
  audio ??= openAudio()
  for (const after of [0, 0.25, 0.5]) thud(after, 3050, 0.03, 0.16)
}

/** Wood on iron, once for every time round. */
export function stirred() {
  audio ??= openAudio()
  for (const after of [0.1, 0.6, 1.1, 1.6]) brush(after, 1100, 0.05, 0.32)
}

export function chew() {
  audio ??= openAudio()
  for (const after of [0, 0.14, 0.31]) brush(after, 1400, 0.1, 0.09)
}

export function scrub() {
  audio ??= openAudio()
  brush(0, 2300, 0.09, 1.5)
  for (const after of [0.2, 0.55, 0.9, 1.2]) brush(after, 4200, 0.05, 0.22)
}
