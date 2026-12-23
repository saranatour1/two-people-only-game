/** Something within reach that E does something to. */
export type Spot = {
  id: string
  x: number
  z: number
  /** Height of the label above the floor. */
  y: number
  label: string
  reach?: number
  /** Spots of one group offer their actions together, under its `name`. */
  group?: string
  name?: string
  run: () => void
}

/** Everything you can do at the spot you are next to, including itself. */
export const actionsAt = (spots: ReadonlyArray<Spot>, near: Spot) =>
  near.group ? spots.filter((spot) => spot.group === near.group) : [near]

/** The closest spot that is within its own reach. */
export function nearestSpot(
  spots: ReadonlyArray<Spot>,
  { x, z }: { x: number; z: number },
  usualReach: number,
): Spot | null {
  let nearest: Spot | null = null
  let best = Infinity
  for (const spot of spots) {
    const distance = Math.hypot(spot.x - x, spot.z - z)
    if (distance < (spot.reach ?? usualReach) && distance < best) {
      nearest = spot
      best = distance
    }
  }
  return nearest
}
