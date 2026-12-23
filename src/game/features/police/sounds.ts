import { useEffect, useRef } from 'react'
import { serverNow } from '../../clock'
import { openAudio } from '../../audio'

/** Made on the spot, like the doorbell in sound.ts. */
let audio: AudioContext | undefined

function tone(
  pitch: number,
  {
    after = 0,
    length,
    volume,
    type = 'sine',
    to = pitch,
  }: {
    after?: number
    length: number
    volume: number
    type?: OscillatorType
    /** The pitch it slides to. */
    to?: number
  },
) {
  audio ??= openAudio()
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.type = type
  voice.frequency.setValueAtTime(pitch, start)
  voice.frequency.exponentialRampToValueAtTime(to, start + length)
  loudness.gain.setValueAtTime(0.0001, start)
  loudness.gain.exponentialRampToValueAtTime(volume, start + 0.015)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio.destination)
  voice.start(start)
  voice.stop(start + length)
}

/** What a shop door does when you did not pay. */
export function alarm() {
  for (const after of [0, 0.3, 0.6, 0.9]) {
    tone(1250, { after, length: 0.14, volume: 0.06, type: 'square' })
    tone(980, {
      after: after + 0.15,
      length: 0.14,
      volume: 0.06,
      type: 'square',
    })
  }
}

/** Two notes, twice, from down in the street. */
export function siren() {
  for (const after of [0, 1.1]) {
    tone(440, { after, length: 0.55, volume: 0.05, type: 'triangle' })
    tone(587, {
      after: after + 0.55,
      length: 0.55,
      volume: 0.05,
      type: 'triangle',
    })
  }
}

export function spray() {
  tone(5200, { length: 0.9, volume: 0.02, type: 'sawtooth', to: 6900 })
}

export function scrape() {
  tone(2300, { length: 0.18, volume: 0.03, type: 'sawtooth', to: 1500 })
}

/** Notes that go together in any order. */
const REED = [392, 440, 523.25, 587.33, 698.46]
/** One reed, slightly out of tune, as harmonicas in cells are. */
export function blow(note: number, after = 0) {
  tone(REED[note], { after, length: 0.42, volume: 0.05, type: 'square' })
  tone(REED[note] * 1.006, {
    after,
    length: 0.42,
    volume: 0.04,
    type: 'sawtooth',
  })
}
export const NOTE_MS = 430
export const playNotes = (notes: ReadonlyArray<number>) =>
  notes.forEach((note, index) => blow(note, (index * NOTE_MS) / 1_000))

const BEAT_MS = 480
const BASS = [55, 55, 65.4, 73.4]
const HOOK = [440, 523, 659, 523, 587, 440, 392, 440]

/** The song, for as long as `volume` is above zero. Both players hear the same bar. */
export function useSong(volume: number) {
  const loud = useRef(volume)
  loud.current = volume
  const on = volume > 0
  useEffect(() => {
    if (!on) return
    let last = -1
    const timer = setInterval(() => {
      const beat = Math.floor(serverNow() / BEAT_MS)
      if (beat === last) return
      last = beat
      const much = loud.current
      if (!much) return
      tone(120, { length: 0.16, volume: 0.5 * much, to: 42 })
      tone(BASS[Math.floor(beat / 4) % 4] * 2, {
        after: 0.24,
        length: 0.2,
        volume: 0.16 * much,
        type: 'sawtooth',
      })
      tone(HOOK[beat % HOOK.length], {
        length: 0.3,
        volume: 0.08 * much,
        type: 'square',
      })
    }, 40)
    return () => clearInterval(timer)
  }, [on])
}
