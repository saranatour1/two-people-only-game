import { openAudio } from '../../audio'

/** Handles, hinges and heavy furniture, made on the spot like game/sound.ts. */
let audio: AudioContext | undefined

function noise(length: number) {
  audio ??= openAudio()
  const size = Math.ceil(audio.sampleRate * length)
  const buffer = audio.createBuffer(1, size, audio.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < size; index++)
    samples[index] = Math.random() * 2 - 1
  const source = audio.createBufferSource()
  source.buffer = buffer
  return { audio, source }
}

/** Noise around one pitch. `steps` says how loud it is, evenly spread over it. */
function rub(
  pitch: number,
  sharp: number,
  length: number,
  steps: ReadonlyArray<number>,
  after = 0,
) {
  const { audio: here, source } = noise(length)
  const start = here.currentTime + after
  const band = here.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = pitch
  band.Q.value = sharp
  const loudness = here.createGain()
  loudness.gain.setValueAtTime(0.0001, start)
  steps.forEach((volume, index) =>
    loudness.gain.linearRampToValueAtTime(
      volume,
      start + (length * (index + 1)) / steps.length,
    ),
  )
  source.connect(band).connect(loudness).connect(here.destination)
  source.start(start)
}

/** The feet of the armchair on the floor, in jerks. */
export function scrape(seconds: number) {
  const jerks = Array.from({ length: 14 }, (_, index) =>
    index === 13 ? 0 : 0.1 + Math.random() * 0.3,
  )
  rub(210, 2.5, seconds, jerks)
  rub(640, 9, seconds, [...jerks.map((one) => one * 0.35), 0])
}

/** The handle, and then the rubber letting go of the frame. */
export function handle(opens: boolean) {
  rub(1900, 4, 0.05, [0.5, 0], 0)
  if (opens) rub(500, 1, 0.3, [0.3, 0.12, 0], 0.16)
  else rub(130, 1, 0.22, [1.2, 0.3, 0], 0.3)
}

/** One number further on the thermostat. */
export const click = () => rub(2600, 6, 0.03, [0.35, 0])
