import { heard } from '../sound/room'
import { hum } from '../sound/sounds'

function tone(
  audio: AudioContext,
  {
    pitch,
    to = pitch,
    volume,
    length,
    after = 0,
  }: {
    pitch: number
    to?: number
    volume: number
    length: number
    after?: number
  },
) {
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.type = 'triangle'
  voice.frequency.setValueAtTime(pitch, start)
  voice.frequency.exponentialRampToValueAtTime(to, start + length)
  loudness.gain.setValueAtTime(volume, start)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio.destination)
  voice.start(start)
  voice.stop(start + length)
}

const STOPS_BY_ITSELF_S = 0.25
let rumble: { audio: AudioContext; loudness: AudioParam } | undefined
export function rumbles(volume: number) {
  const audio = heard()
  if (!audio) return
  if (rumble?.audio !== audio) {
    if (!volume) return
    const loudness = hum({ audio, into: audio.destination }, 'lowpass', 220)
    rumble = { audio, loudness }
  }
  const { loudness } = rumble
  const now = audio.currentTime
  loudness.cancelScheduledValues(now)
  loudness.setTargetAtTime(document.hidden ? 0 : volume, now, 0.06)
  loudness.setTargetAtTime(0, now + STOPS_BY_ITSELF_S, 0.06)
}

export function thud() {
  const audio = heard()
  if (audio) tone(audio, { pitch: 95, to: 48, volume: 0.28, length: 0.18 })
}

export function clatter(pins: number) {
  const audio = heard()
  if (!audio) return
  for (let pin = 0; pin < pins; pin++)
    tone(audio, {
      pitch: 820 + Math.random() * 520,
      to: 420,
      volume: 0.11,
      length: 0.07,
      after: pin * 0.018,
    })
}

export function cheer() {
  const audio = heard()
  if (!audio) return
  for (const [index, pitch] of [523, 659, 784, 1047].entries())
    tone(audio, {
      pitch,
      volume: 0.06,
      length: index === 3 ? 0.55 : 0.15,
      after: index * 0.11,
    })
}
