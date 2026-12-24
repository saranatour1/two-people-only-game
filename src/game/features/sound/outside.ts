import type { WindowIs } from '../../../../convex/lib/air'
import { hourAt } from '../../../../convex/lib/clock'
import { serverNow } from '../../clock'
import type { Place } from '../../world/levels'
import { walker } from '../../world/walker'
import { weatherAt } from '../../world/weather'
import { AREA } from '../tiergarten/places'
import { birdsong } from '../tiergarten/sounds'
import { birdsAt, cricketsAt, owlsAt, strokesBetween } from './hours'
import { heard } from './room'
import { bell, cricket, hum, owl, tick } from './sounds'
import type { Out } from './sounds'

/** How often the sounds around you are looked after. */
export const LISTEN_MS = 250

/** How much of the street comes in, and the highest pitch that does. */
const HEARD_THROUGH_WALLS = {
  closed: { through: 0.07, highest: 500 },
  tilted: { through: 0.3, highest: 2_600 },
  open: { through: 0.55, highest: 7_000 },
} satisfies Record<WindowIs, unknown>
const STREET = { through: 1, highest: 18_000 }
const STAIRWELL = { through: 0.05, highest: 700 }
const NOTHING = { through: 0, highest: 500 }

const throughTo = (place: Place, window: WindowIs) => {
  if (place === 'town') return STREET
  if (place === 'flat') return HEARD_THROUGH_WALLS[window]
  if (place === 'visit') return HEARD_THROUGH_WALLS.closed
  return place === 'stairs' ? STAIRWELL : NOTHING
}

const CLOCK = { x: -4, z: -4.95, reach: 3.2 }
const CRICKETS = [
  { pitch: 4350, side: -0.7, every: 1.15 },
  { pitch: 4620, side: 0.6, every: 0.92 },
  { pitch: 4180, side: 0.1, every: 1.4 },
] as const

function build(audio: AudioContext) {
  const door = audio.createBiquadFilter()
  door.type = 'lowpass'
  const loudness = audio.createGain()
  loudness.gain.value = 0
  door.connect(loudness).connect(audio.destination)
  return {
    audio,
    door,
    loudness: loudness.gain,
    out: { audio, into: door } satisfies Out,
    wind: hum({ audio, into: door }, 'lowpass', 420),
    rain: hum({ audio, into: door }, 'bandpass', 2_900),
    fridges: hum({ audio, into: audio.destination }, 'bandpass', 190),
    rubs: CRICKETS.map(() => 0),
    gust: { until: 0, much: 1 },
    ticks: 0,
    hour: hourAt(serverNow()),
  }
}

let around: ReturnType<typeof build> | undefined

/** From somewhere on your left or right, from -1 to 1. */
function aside({ audio, into }: Out, side: number): Out {
  const pan = audio.createStereoPanner()
  pan.pan.value = side
  pan.connect(into)
  return { audio, into: pan }
}
const anywhere = () => Math.random() * 1.6 - 0.8

const isInGarden = () =>
  walker.x > AREA.minX &&
  walker.x < AREA.maxX &&
  walker.z > AREA.minZ &&
  walker.z < AREA.maxZ

/** Call it every `LISTEN_MS`. */
export function listen(place: Place, window: WindowIs) {
  const audio = heard()
  if (!audio) return
  around ??= build(audio)
  const { door, loudness, out, wind, rain, fridges, gust, rubs } = around
  const now = audio.currentTime
  const { through, highest } = throughTo(place, window)
  loudness.setTargetAtTime(document.hidden ? 0 : through, now, 0.35)
  door.frequency.setTargetAtTime(highest, now, 0.2)
  fridges.setTargetAtTime(
    place === 'store' && !document.hidden ? 0.05 : 0,
    now,
    0.5,
  )

  const hour = hourAt(serverNow())
  const strokes = strokesBetween(around.hour, hour)
  around.hour = hour
  if (document.hidden || through === 0) return
  const weather = weatherAt(serverNow())
  rain.setTargetAtTime(0.09 * weather.rain, now, 1.2)

  if (now > gust.until) {
    gust.until = now + 2 + Math.random() * 5
    gust.much = 0.4 + Math.random() ** 2 * 1.5
    wind.setTargetAtTime(0.03 * gust.much, now, 1.8)
  }
  if (strokes) bell(aside(out, 0.35), strokes)

  /** Something that happens `times` a minute, now and then. */
  const happens = (times: number) =>
    Math.random() < (times / 60_000) * LISTEN_MS
  // The Tiergarten has birds of its own.
  if (!(place === 'town' && isInGarden()) && happens(birdsAt(hour, weather)))
    birdsong(0.016, aside(out, anywhere()).into)
  if (happens(owlsAt(hour))) owl(aside(out, anywhere()))
  // No cricket sings in the cold or in the rain.
  const awake =
    weather.bare || weather.rain > 0 ? 0 : cricketsAt(hour) * CRICKETS.length
  CRICKETS.forEach(({ pitch, side, every }, index) => {
    if (index >= awake || now < rubs[index]) return
    // Now and then one of them stops to think.
    rubs[index] = now + every * (Math.random() < 0.06 ? 5 : 1)
    cricket(aside(out, side), pitch)
  })

  around.ticks += 1
  const near =
    1 - Math.hypot(walker.x - CLOCK.x, walker.z - CLOCK.z) / CLOCK.reach
  if (place === 'flat' && near > 0 && around.ticks % 4 === 0)
    tick({ audio, into: audio.destination }, around.ticks % 8 === 0, near)
}
