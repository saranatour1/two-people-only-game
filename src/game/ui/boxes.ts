/** Where something is on the page, in pixels. */
export type Box = { left: number; top: number; right: number; bottom: number }

export const meet = (one: Box, two: Box) =>
  one.left < two.right &&
  two.left < one.right &&
  one.top < two.bottom &&
  two.top < one.bottom

/** What always lies over the game. Everything that says so in its `data-over-map`. */
export const boxesOver = (): Array<Box> =>
  [...document.querySelectorAll('[data-over-map]')].map((element) =>
    element.getBoundingClientRect(),
  )

/** Room between a label and what it makes room for. */
const GAP = 8

/** The shortest way out from under everything in `taken`, or none if it is stuck. */
export function dodge(
  box: Box,
  taken: ReadonlyArray<Box>,
  size: { width: number; height: number },
): { x: number; y: number } {
  const moved = ({ x, y }: { x: number; y: number }) => ({
    left: box.left + x,
    top: box.top + y,
    right: box.right + x,
    bottom: box.bottom + y,
  })
  const still = { x: 0, y: 0 }
  const isFree = (way: { x: number; y: number }) => {
    const there = moved(way)
    return (
      there.left >= 0 &&
      there.top >= 0 &&
      there.right <= size.width &&
      there.bottom <= size.height &&
      !taken.some((other) => meet(there, other))
    )
  }
  if (!taken.some((other) => meet(box, other))) return still
  const ways = taken.flatMap((other) => [
    { x: 0, y: other.bottom + GAP - box.top },
    { x: 0, y: other.top - GAP - box.bottom },
    { x: other.right + GAP - box.left, y: 0 },
    { x: other.left - GAP - box.right, y: 0 },
  ])
  ways.sort((one, two) => Math.abs(one.x + one.y) - Math.abs(two.x + two.y))
  return ways.find(isFree) ?? still
}
