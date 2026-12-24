import {
  COIN,
  TRAIN_ARRIVES_MS,
  railwayLight,
} from '../../../../convex/lib/death.ts'

type Point = readonly [x: number, z: number]

/** A track of `src/assets/soltau/town.json`, south of the train that waits. */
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
const TRAIN_SPEED = 30
export const TRAIN_LENGTH = 54
/** Beside the track, on the side of the station, and not in front of the coin. */
export const SIGNAL_POST = { x: COIN.x + 4.6, z: COIN.z - 2.3 }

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

/** Half a car, and half a person. */
const TRAIN_HITS_WITHIN_M = 1.65

/** Where on the track someone is, or null while they are not on the rails. */
export function onRails({ x, z }: { x: number; z: number }) {
  let start = 0
  for (const [part, length] of lengths.entries()) {
    const [ax, az] = TRACK[part]
    const [bx, bz] = TRACK[part + 1]
    const [ux, uz] = [(bx - ax) / length, (bz - az) / length]
    const along = (x - ax) * ux + (z - az) * uz
    /** Metres to the south of the middle, less than 0 to the north. */
    const aside = (z - az) * ux - (x - ax) * uz
    if (along >= 0 && along <= length && Math.abs(aside) < TRAIN_HITS_WITHIN_M)
      return { metres: start + along, aside, across: { x: -uz, z: ux } }
    start += length
  }
  return null
}

/** Somewhere beside the rails, for whoever jumps out of the way. */
export function besideRails(
  { x, z }: { x: number; z: number },
  free: (x: number, z: number) => boolean,
) {
  const at = onRails({ x, z })
  if (!at) return null
  const { aside, across } = at
  const near = aside < 0 ? -1 : 1
  for (const side of [near, -near])
    for (const out of [2.2, 2.8, 3.4]) {
      const by = side * out - aside
      const spot = { x: x + across.x * by, z: z + across.z * by }
      if (free(spot.x, spot.z)) return spot
    }
  return null
}

/** How far along the coin lies. */
export const COIN_ALONG_TRACK_M = (() => {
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
  const { since } = railwayLight(now)
  const metres =
    COIN_ALONG_TRACK_M + ((since - TRAIN_ARRIVES_MS) / 1_000) * TRAIN_SPEED
  return metres > TRAIN_LENGTH && metres < LENGTH ? metres : null
}

/** Whether a train whose front is this far along the track is at this point. */
export function isInTrain(point: { x: number; z: number }, front: number) {
  const at = onRails(point)
  return at !== null && at.metres <= front && at.metres >= front - TRAIN_LENGTH
}
