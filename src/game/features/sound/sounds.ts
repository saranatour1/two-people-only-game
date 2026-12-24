/**
 * What a town and a flat sound like, made on the spot. All of it is quieter than
 * anything that happens in the game: it should be missed, not noticed.
 */

/** Where a sound goes: straight to the speakers, or through a wall first. */
export type Out = { audio: BaseAudioContext; into: AudioNode }

const noises = new WeakMap<BaseAudioContext, AudioBuffer>()
/** Four seconds of noise, with more of it down low, as in wind and in shoes. */
function noiseOf(audio: BaseAudioContext) {
  const known = noises.get(audio)
  if (known) return known
  const size = audio.sampleRate * 4
  const buffer = audio.createBuffer(1, size, audio.sampleRate)
  const samples = buffer.getChannelData(0)
  let low = 0
  for (let index = 0; index < size; index++) {
    const white = Math.random() * 2 - 1
    low = low * 0.96 + white * 0.04
    samples[index] = white * 0.35 + low * 2.2
  }
  // The end runs into the beginning, so that nobody hears where it starts again.
  const seam = Math.floor(audio.sampleRate / 4)
  for (let index = 0; index < seam; index++) {
    const share = index / seam
    samples[size - seam + index] =
      samples[size - seam + index] * (1 - share) + samples[index] * share
  }
  noises.set(audio, buffer)
  return buffer
}

/** A short burst of noise around one pitch. */
function brush(
  { audio, into }: Out,
  {
    pitch,
    sharp = 0.8,
    volume,
    length,
    after = 0,
    rise = 0.004,
  }: {
    pitch: number
    sharp?: number
    volume: number
    length: number
    after?: number
    rise?: number
  },
) {
  const start = audio.currentTime + after
  const source = audio.createBufferSource()
  source.buffer = noiseOf(audio)
  const band = audio.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = pitch
  band.Q.value = sharp
  const loudness = audio.createGain()
  loudness.gain.setValueAtTime(0.0001, start)
  loudness.gain.exponentialRampToValueAtTime(volume, start + rise)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  source.connect(band).connect(loudness).connect(into)
  source.start(start, Math.random() * 3)
  source.stop(start + length)
}

/** One clean note that dies away, sliding if it is told to. */
function note(
  { audio, into }: Out,
  {
    pitch,
    to = pitch,
    volume,
    length,
    after = 0,
    rise = 0.004,
  }: {
    pitch: number
    to?: number
    volume: number
    length: number
    after?: number
    rise?: number
  },
) {
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.frequency.setValueAtTime(pitch, start)
  voice.frequency.exponentialRampToValueAtTime(to, start + length)
  loudness.gain.setValueAtTime(0.0001, start)
  loudness.gain.exponentialRampToValueAtTime(volume, start + rise)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(into)
  voice.start(start)
  voice.stop(start + length)
}

/** What is under somebody's shoes. */
export type Floor = 'stone' | 'grass' | 'snow' | 'wood' | 'rug' | 'tiles'

/** One step. `volume` is 1 for your own at a walk. */
export function footfall(out: Out, floor: Floor, volume: number) {
  // No two steps are the same.
  const own = 0.85 + Math.random() * 0.3
  const loud = volume * own
  if (floor === 'grass') {
    brush(out, {
      pitch: 2600 * own,
      sharp: 0.5,
      volume: 0.05 * loud,
      length: 0.13,
      rise: 0.03,
    })
    note(out, { pitch: 85, to: 55, volume: 0.04 * loud, length: 0.07 })
  } else if (floor === 'snow') {
    // It gives way in two goes, with a creak.
    for (const after of [0, 0.07])
      brush(out, {
        pitch: (after ? 1500 : 2300) * own,
        sharp: 1.4,
        volume: 0.075 * loud,
        length: 0.12,
        after,
        rise: 0.025,
      })
    note(out, { pitch: 75, to: 50, volume: 0.03 * loud, length: 0.08 })
  } else if (floor === 'rug') {
    brush(out, { pitch: 420, volume: 0.05 * loud, length: 0.09, rise: 0.015 })
    note(out, { pitch: 95, to: 60, volume: 0.05 * loud, length: 0.08 })
  } else if (floor === 'wood') {
    note(out, { pitch: 165 * own, to: 90, volume: 0.1 * loud, length: 0.09 })
    brush(out, {
      pitch: 750 * own,
      sharp: 1.6,
      volume: 0.1 * loud,
      length: 0.05,
    })
  } else {
    // A heel, and a little grit under the rest of the shoe.
    const bright = floor === 'tiles' ? 2100 : 1500
    brush(out, {
      pitch: bright * own,
      sharp: 1.2,
      volume: 0.13 * loud,
      length: 0.035,
    })
    note(out, { pitch: 130, to: 75, volume: 0.06 * loud, length: 0.06 })
    if (floor === 'stone')
      brush(out, {
        pitch: 3200,
        volume: 0.025 * loud,
        length: 0.07,
        after: 0.03,
        rise: 0.02,
      })
  }
}

/** Seconds from one stroke of the church bell to the next. */
const BELL_STROKE_EVERY_S = 1.9
/** A bell is a few notes that do not belong together. */
const BELL_NOTES = [
  [0.5, 0.5, 5],
  [1, 1, 3.6],
  [1.19, 0.55, 2.6],
  [1.5, 0.3, 2],
  [2, 0.45, 1.6],
  [2.66, 0.16, 0.9],
] as const
export function bell(out: Out, strokes: number) {
  for (let stroke = 0; stroke < strokes; stroke++)
    for (const [times, loud, length] of BELL_NOTES)
      note(out, {
        pitch: 392 * times,
        volume: 0.017 * loud,
        length,
        after: stroke * BELL_STROKE_EVERY_S,
        rise: 0.012,
      })
}

/** A cricket: three quick rubs, and then it listens. */
export function cricket(out: Out, pitch: number) {
  for (let rub = 0; rub < 3; rub++)
    note(out, {
      pitch,
      volume: 0.006,
      length: 0.045,
      after: rub * 0.06,
      rise: 0.012,
    })
}

/** A tawny owl: one long call, a pause, and one that trembles. */
export function owl(out: Out) {
  note(out, { pitch: 430, to: 395, volume: 0.016, length: 0.8, rise: 0.2 })
  note(out, {
    pitch: 400,
    to: 410,
    volume: 0.008,
    length: 0.16,
    after: 2.6,
    rise: 0.05,
  })
  for (let shake = 0; shake < 9; shake++)
    note(out, {
      pitch: 440 - shake * 5,
      to: 415 - shake * 5,
      volume: 0.015 * (0.6 + 0.4 * Math.sin((shake / 8) * Math.PI)),
      length: 0.15,
      after: 2.9 + shake * 0.115,
      rise: 0.04,
    })
}

/** The clock on the wall, for whoever stands next to it. */
export const tick = (out: Out, tock: boolean, volume: number) =>
  brush(out, {
    pitch: tock ? 1700 : 2300,
    sharp: 5,
    volume: 0.09 * volume,
    length: 0.025,
    rise: 0.002,
  })

/** Something that goes on: wind, or a row of fridges. Starts silent. */
export function hum(
  { audio, into }: Out,
  type: 'lowpass' | 'bandpass',
  pitch: number,
) {
  const source = audio.createBufferSource()
  source.buffer = noiseOf(audio)
  source.loop = true
  const filter = audio.createBiquadFilter()
  filter.type = type
  filter.frequency.value = pitch
  const loudness = audio.createGain()
  loudness.gain.value = 0
  source.connect(filter).connect(loudness).connect(into)
  source.start()
  return loudness.gain
}

/** Bare walls that throw everything back, for `seconds`. */
export function echo(audio: BaseAudioContext, seconds: number) {
  const size = Math.ceil(audio.sampleRate * seconds)
  const buffer = audio.createBuffer(2, size, audio.sampleRate)
  for (let side = 0; side < 2; side++) {
    const samples = buffer.getChannelData(side)
    for (let index = 0; index < size; index++)
      samples[index] = (Math.random() * 2 - 1) * Math.exp((-6 * index) / size)
  }
  const walls = audio.createConvolver()
  walls.buffer = buffer
  return walls
}
