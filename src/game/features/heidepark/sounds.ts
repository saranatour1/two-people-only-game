import { isAboard } from '../../world/aboard'
import { mover, walker } from '../../world/walker'
import { heard } from '../sound/room'
import { hum, pluck, tick } from '../sound/sounds'
import type { Out } from '../sound/sounds'
import type { Frame } from './course'
import { CENTRES } from './layout'
import { kalmarRide, nachtflugRide, rideOf, seatedOn } from './rides'
import type { Attraction } from './rides'
import { trainAt } from './track'
import type { TrainId } from './track'
import { Quaternion, Vector3 } from 'three'

const TOP_SPEED = 30
const HALF_AS_LOUD_AT_M = 14
const CHAIN_CLACK_EVERY_S = 0.22
const LOUD = { rumble: 0.55, wind: 0.16, clack: 0.5, organ: 0.03 }
const COASTERS = ['koloss', 'kalmar', 'nachtflug'].map(rideOf)
const LIFT_ENDS_AT_M: Record<string, number> = { kalmar: 88, nachtflug: 84 }

let playing:
  | { out: Out; rumble: AudioParam; wind: AudioParam; master: GainNode }
  | undefined
let clacked = 0
let isTock = false
const frame: Frame = { at: new Vector3(), turn: new Quaternion() }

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

function isLifted({ id }: Attraction, group: number, now: number) {
  if (id === 'koloss') return trainAt(group as TrainId, now).isLifted
  const { isIn, metres } = (id === 'kalmar' ? kalmarRide : nachtflugRide).train(
    group,
    now,
  )
  return !isIn && metres > 20 && metres < LIFT_ENDS_AT_M[id]
}

const WALTZ = [
  [0, 7, 12],
  [16, 12, 7],
  [14, 11, 7],
  [17, 14, 11],
  [16, 12, 7],
  [19, 16, 12],
  [17, 14, 9],
  [14, 11, 7],
  [12, 7, 4],
  [16, 12, 7],
  [21, 17, 12],
  [19, 17, 12],
  [16, 12, 7],
  [14, 11, 5],
  [12, 7, 4],
  [12, 4, 0],
] as const
const BEAT_S = 0.3
const ORGAN_HEARD_WITHIN_M = 34
const MIDDLE_C = 392
let beat = -1

function organ(out: Out, now: number) {
  const { x, z } = CENTRES.karussell
  const away = Math.hypot(walker.x - x, walker.z - z)
  const next = Math.floor(now / 1000 / BEAT_S)
  if (next === beat) return
  beat = next
  if (away > ORGAN_HEARD_WITHIN_M || rideOf('karussell').at(0, now).isIn) return
  const near = (1 - away / ORGAN_HEARD_WITHIN_M) ** 1.5 * LOUD.organ
  const bar = WALTZ[Math.floor(beat / 3) % WALTZ.length]
  const step = beat % 3
  const pitch = (steps: number) => MIDDLE_C * 2 ** (steps / 12)
  pluck(out, pitch(bar[step]), near, step ? 0.4 : 0.85)
  if (!step) pluck(out, pitch(bar[2] - 24), near * 0.8, 0.7)
}

function go(now: number, seconds: number) {
  const audio = heard()
  if (!audio) return
  const { rumble, wind, out } = playing ?? begin(audio)
  const own = isAboard(mover.doing?.id) ? seatedOn(walker) : null
  let [rumbles, blows, clacks] = [0, 0, 0]
  if (own) {
    const share = Math.min(1, own.ride.speed(own.seat.group, now) / TOP_SPEED)
    blows = share ** 1.6
    if (COASTERS.includes(own.ride)) {
      const isUp = isLifted(own.ride, own.seat.group, now)
      rumbles = isUp ? 0.15 : share
      if (isUp) clacks = 1
    }
  } else
    for (const ride of COASTERS)
      for (let group = 0; group < ride.groups; group++) {
        const { x, y, z } = ride.frame(
          { group, row: 0, side: 0 },
          now,
          frame,
        ).at
        const away = Math.hypot(x - walker.x, y, z - walker.z)
        const near = HALF_AS_LOUD_AT_M / (HALF_AS_LOUD_AT_M + away)
        const isUp = isLifted(ride, group, now)
        const share = Math.min(1, ride.speed(group, now) / TOP_SPEED)
        rumbles = Math.max(rumbles, near * (isUp ? 0.15 : share))
        if (isUp) clacks = Math.max(clacks, near)
      }
  const soon = audio.currentTime
  const isQuiet = document.hidden
  rumble.setTargetAtTime(isQuiet ? 0 : rumbles * LOUD.rumble, soon, 0.12)
  wind.setTargetAtTime(isQuiet ? 0 : blows * LOUD.wind, soon, 0.12)
  if (!isQuiet) organ(out, now)
  clacked += seconds
  if (isQuiet || clacks < 0.05 || clacked < CHAIN_CLACK_EVERY_S) return
  clacked = 0
  isTock = !isTock
  tick(out, isTock, clacks * LOUD.clack)
}

function stop() {
  playing?.master.disconnect()
  playing = undefined
}

export const roar = { go, stop }
