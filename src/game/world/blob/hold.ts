/** How high whatever they hold may reach, so that you still see the face. */
const HELD_NO_HIGHER_THAN = 0.71
/** The highest and the lowest it is held, in metres above the floor. */
const [CHEST, KNEES] = [0.5, 0.26]
/** From the middle of a hand to the palm. */
const HAND_TO_PALM_M = 0.05

type Size = {
  low: number
  high: number
  /** How far it sticks out from its middle towards its bearer, and away. */
  back: number
  front: number
}

/**
 * Where something is held: right against the belly, with a hand on either side.
 * `deepAt` is how far the body reaches forward at a height, `tall` how much
 * taller than usual they are and `lap` how much of a lap is in the way.
 */
export function holdAt(
  { low, high, back, front }: Size,
  hands: number,
  deepAt: (y: number) => number,
  tall: number,
  lap: number,
) {
  const height = high - low
  const bottom =
    Math.min(
      CHEST,
      Math.max(KNEES + (CHEST - KNEES) * lap, HELD_NO_HIGHER_THAN - height),
    ) * tall
  let deep = 0
  for (let step = 0; step <= 6; step++)
    deep = Math.max(deep, deepAt(bottom + (height * step) / 6))
  return {
    load: { y: bottom - low, z: deep + back },
    hand: {
      side: hands / 2 + HAND_TO_PALM_M,
      y: bottom + Math.min(0.15, height * 0.45),
      z: deep + Math.min(0.09, (back + front) / 2),
    },
  }
}
