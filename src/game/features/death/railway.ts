import { COIN, TRAIN_ARRIVES_MS, signal } from '../../../../convex/lib/death.ts'

type Point = readonly [x: number, z: number]

/** A track of `public/soltau/town.json`, south of the train that waits. */
const TRACK: ReadonlyArray<Point> = [
  [-800.4, 217.1],
  [-795.6, 218.7],
  [-752.8, 230.2],
  [-701.1, 248.6],
  [-662.8, 260.2],
  [-655.9, 262.1],
  [-560, 287.3],
  [-504.7, 302.4],
  [-473.9, 310.1],
  [-435.5, 317.4],
  [-383.1, 327.4],
  [-352.7, 334.5],
  [-272.2, 355.8],
  [-175.9, 382.9],
]
const lengths = TRACK.slice(1).map(([x, z], index) =>
  Math.hypot(x - TRACK[index][0], z - TRACK[index][1]),
)
const LENGTH = lengths.reduce((sum, length) => sum + length, 0)
/** Metres a second. */
const SPEED = 30
export const TRAIN_LENGTH = 54

/** A point on the track, some metres from its western end. */
export function onTrack(metres: number) {
  let left = Math.min(LENGTH, Math.max(0, metres))
  let part = 0
  while (part < lengths.length - 1 && left > lengths[part])
    left -= lengths[part++]
  const [ax, az] = TRACK[part]
  const [bx, bz] = TRACK[part + 1]
  const share = left / lengths[part]
  return {
    x: ax + (bx - ax) * share,
    z: az + (bz - az) * share,
    /** So that a train built along x follows the rails. */
    turn: -Math.atan2(bz - az, bx - ax),
  }
}

/** How far along the coin lies. */
export const COIN_AT = (() => {
  let best = { away: Infinity, metres: 0 }
  for (let metres = 0; metres < LENGTH; metres += 0.5) {
    const { x, z } = onTrack(metres)
    const away = Math.hypot(x - COIN.x, z - COIN.z)
    if (away < best.away) best = { away, metres }
  }
  return best.metres
})()

/** How far along the front of the train is, or null while none is in sight. */
export function trainFront(now: number): number | null {
  const { since } = signal(now)
  const metres = COIN_AT + ((since - TRAIN_ARRIVES_MS) / 1_000) * SPEED
  return metres > TRAIN_LENGTH && metres < LENGTH ? metres : null
}
