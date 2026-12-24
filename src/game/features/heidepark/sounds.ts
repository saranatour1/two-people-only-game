import { isAboard } from '../../world/aboard'
import { mover, walker } from '../../world/walker'
import { heard } from '../sound/room'
import { hum, tick } from '../sound/sounds'
import type { Out } from '../sound/sounds'
import { frameAt, seatOf, trainAt } from './track'
import type { Frame, TrainId } from './track'

/** As fast as it gets, in metres a second. */
const TOP_SPEED = 30
/** How far away from the track it is half as loud. */
const HALF_AS_LOUD_AT_M = 14
/** Seconds between two clacks of the chain that pulls it up. */
const CHAIN_CLACK_EVERY_S = 0.22
const LOUD = { rumble: 0.55, wind: 0.16, clack: 0.5 }

let playing:
  | { out: Out; rumble: AudioParam; wind: AudioParam; master: GainNode }
  | undefined
let clacked = 0
let isTock = false
let frame: Frame | undefined

function begin(audio: AudioContext) {
  const master = audio.createGain()
  master.connect(audio.destination)
  const out = { audio, into: master }
  playing = {
    out,
    master,
    rumble: hum(out, 'lowpass', 150),
    wind: hum(out, 'bandpass', 900),
  }
  return playing
}

/** What the trains sound like from where you are, on every frame. */
function go(now: number, seconds: number) {
  const audio = heard()
  if (!audio) return
  const { rumble, wind, out } = playing ?? begin(audio)
  const own = isAboard(mover.doing?.id) ? seatOf(walker).train : null
  let [rumbles, blows, clacks] = [0, 0, 0]
  for (const id of [0, 1] as Array<TrainId>) {
    const { metres, speed, isLifted } = trainAt(id, now)
    frame = frameAt(metres, frame)
    const { x, y, z } = frame.at
    const away = own === id ? 0 : Math.hypot(x - walker.x, y, z - walker.z)
    // Whoever rides hears nothing of the other one.
    const near =
      own === null || own === id
        ? HALF_AS_LOUD_AT_M / (HALF_AS_LOUD_AT_M + away)
        : 0
    const share = Math.min(1, speed / TOP_SPEED)
    rumbles = Math.max(rumbles, near * (isLifted ? 0.15 : share))
    if (own === id) blows = share ** 2
    if (isLifted) clacks = Math.max(clacks, near)
  }
  const soon = audio.currentTime
  const isQuiet = document.hidden
  rumble.setTargetAtTime(isQuiet ? 0 : rumbles * LOUD.rumble, soon, 0.12)
  wind.setTargetAtTime(isQuiet ? 0 : blows * LOUD.wind, soon, 0.12)
  clacked += seconds
  if (isQuiet || clacks < 0.05 || clacked < CHAIN_CLACK_EVERY_S) return
  clacked = 0
  isTock = !isTock
  tick(out, isTock, clacks * LOUD.clack)
}

/** Silence, for when you have left the park. */
function stop() {
  playing?.master.disconnect()
  playing = undefined
}

export const roar = { go, stop }
