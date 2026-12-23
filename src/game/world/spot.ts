/** Something within reach that E does something to. */
export type Spot = {
  id: string
  x: number
  z: number
  /** Height of the label above the floor. */
  y: number
  label: string
  reach?: number
  /** How far away it is from you, if it is too large for its middle to count. */
  away?: (you: { x: number; z: number }) => number
  /** Spots of one group offer their actions together, under its `name`. */
  group?: string
  name?: string
  /** Cannot be done now. The label says why, and shows no key. */
  off?: boolean
  /** Comes before the others, such as the pet that is there. */
  first?: boolean
  run: () => void
}

/**
 * Everything you can do at the spot you are next to, including itself. A pet on
 * the floor beside the bed or the sofa is offered together with them, so that
 * neither takes the key from the other.
 */
export function actionsAt(
  spots: ReadonlyArray<Spot>,
  near: Spot,
  you: { x: number; z: number },
): Array<Spot> {
  if (!near.group) return [near]
  const firstFirst = (group: string) => {
    const all = spots.filter((spot) => spot.group === group)
    return [...all.filter((spot) => spot.first), ...all.filter((s) => !s.first)]
  }
  const beside = nearestSpot(
    spots.filter(
      (spot) =>
        spot.group !== undefined &&
        spot.group !== near.group &&
        Boolean(spot.first) !== Boolean(near.first),
    ),
    you,
    REACH,
  )
  return [near.group, ...(beside?.group ? [beside.group] : [])].flatMap(
    firstFirst,
  )
}

/** How close you have to be to most things, in metres. */
export const REACH = 1.3

/** The closest spot that is within its own reach. */
export function nearestSpot(
  spots: ReadonlyArray<Spot>,
  you: { x: number; z: number },
  usualReach: number,
): Spot | null {
  let nearest: Spot | null = null
  let best = Infinity
  for (const spot of spots) {
    const distance =
      spot.away?.(you) ?? Math.hypot(spot.x - you.x, spot.z - you.z)
    if (distance < (spot.reach ?? usualReach) && distance < best) {
      nearest = spot
      best = distance
    }
  }
  return nearest
}
