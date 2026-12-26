const MOST_NEARBY = 8
const NEARBY_WITHIN_M = 150

type Point = { x: number; z: number }

export function nearestTo<One>(
  { x, z }: Point,
  list: ReadonlyArray<One>,
  spotOf: (one: One) => Point,
): Array<One> {
  const away = (one: One) => {
    const spot = spotOf(one)
    return Math.hypot(spot.x - x, spot.z - z)
  }
  return list
    .filter((one) => away(one) <= NEARBY_WITHIN_M)
    .sort((one, two) => away(one) - away(two))
    .slice(0, MOST_NEARBY)
}
