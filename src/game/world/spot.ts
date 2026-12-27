export type Spot = {
  id: string
  x: number
  z: number
  y: number
  label: string
  reach?: number
  away?: (you: { x: number; z: number }) => number
  group?: string
  name?: string
  note?: string
  off?: boolean
  aboard?: boolean
  first?: boolean
  /** On a phone one tap does this, and a small button beside it opens the rest. */
  leads?: boolean
  rank?: 1 | -1
  run: () => void
}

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
    USUAL_REACH_M,
  )
  return [near.group, ...(beside?.group ? [beside.group] : [])].flatMap(
    firstFirst,
  )
}

export const USUAL_REACH_M = 1.3
const FACES_WITHIN = Math.PI / 3
const STANDS_AT_IT_M = 0.35

type You = { x: number; z: number; turn: number }

const distanceTo = (spot: Spot, you: { x: number; z: number }) =>
  spot.away?.(you) ?? Math.hypot(spot.x - you.x, spot.z - you.z)

const standsAt = (spot: Spot, you: You) =>
  distanceTo(spot, you) < STANDS_AT_IT_M

function faces(spot: Spot, you: You) {
  const toward = Math.atan2(spot.x - you.x, spot.z - you.z)
  return Math.cos(toward - you.turn) > Math.cos(FACES_WITHIN)
}

export function spotToUse(
  spots: ReadonlyArray<Spot>,
  you: You,
  usualReach: number,
): Spot | null {
  const nearest = nearestSpot(spots, you, usualReach)
  if (nearest?.group !== 'partner') return nearest
  const thing = nearestSpot(
    spots.filter(({ group }) => group !== 'partner'),
    you,
    usualReach,
  )
  const isOffered = spots.some(
    ({ group, rank }) => group === 'partner' && rank === 1,
  )
  if (!thing || isOffered || standsAt(nearest, you)) return nearest
  const isForPartner =
    faces(nearest, you) && !faces(thing, you) && !standsAt(thing, you)
  return isForPartner ? nearest : thing
}

export function nearestSpot(
  spots: ReadonlyArray<Spot>,
  you: { x: number; z: number },
  usualReach: number,
): Spot | null {
  const ranks = new Map<string, number>()
  for (const { group, rank } of spots) if (group && rank) ranks.set(group, rank)
  let nearest: Spot | null = null
  let best = Infinity
  let highest = -Infinity
  for (const spot of spots) {
    const distance = distanceTo(spot, you)
    if (distance >= (spot.reach ?? usualReach)) continue
    const rank = spot.rank ?? ranks.get(spot.group ?? '') ?? 0
    if (rank > highest || (rank === highest && distance < best)) {
      nearest = spot
      best = distance
      highest = rank
    }
  }
  return nearest
}
