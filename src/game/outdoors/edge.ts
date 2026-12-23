type Size = { width: number; height: number }
/** Where a place is on the page. Behind the camera, only its direction counts. */
export type Seen = { x: number; y: number; behind: boolean }
export type Label = { left: number; top: number }

/** The bars at the top and the buttons at the bottom stay free. */
const SIDE = 80
const TOP = 206
const BOTTOM = 90
/** Closer to a side than this, a label lines up with it. */
const NEAR_SIDE = 120
/** Labels closer than this cover each other. */
const COLUMN = 170
const ROW = 44

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value))

const inside = ({ x, y }: Seen, { width, height }: Size): Label => ({
  left: clamp(x, SIDE, width - SIDE),
  top: clamp(y, TOP, height - BOTTOM),
})

/** Where the label goes while its place is in the picture, or null. */
export function inPicture(at: Seen, size: Size): Label | null {
  const { left, top } = inside(at, size)
  const near = Math.hypot(left - at.x, top - at.y) <= 40
  return near && !at.behind ? { left, top } : null
}

/** Where the label of a place outside the picture waits, clear of `others`. */
export function atEdge(at: Seen, size: Size, others: ReadonlyArray<Label>) {
  const { width, height } = size
  let to = at
  if (at.behind) {
    // It leads out of the picture.
    const right = at.x - width / 2
    const down = at.y - height / 2
    const far = (width + height) / (Math.hypot(right, down) || 1)
    to = { ...at, x: width / 2 + right * far, y: height / 2 + down * far }
  }
  const label = inside(to, size)
  const { left } = label
  let { top } = label
  // Away from the bars, until there is room.
  const row = top > height / 2 ? -ROW : ROW
  while (
    others.some(
      (one) =>
        Math.abs(one.left - left) < COLUMN && Math.abs(one.top - top) < ROW - 2,
    )
  )
    top += row
  return {
    left,
    top,
    side:
      left < NEAR_SIDE ? 'left' : left > width - NEAR_SIDE ? 'right' : 'none',
    /** Which way the place is, in degrees clockwise from the right. */
    toward: (Math.atan2(to.y - top, to.x - left) * 180) / Math.PI,
  }
}
