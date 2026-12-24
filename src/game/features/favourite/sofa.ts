import type { Point } from '../../world/path'

/** How far in front of the sofa it walks up and down. */
const PACING_X = 1.85
/** In front of each of the two seats. */
const SIDES = [1.9, 2.7] as const
const MIDDLE = 2.3
/** It looks at the two of you, with its back to the table. */
const FACING = -Math.PI / 2

/** Where it stands, by the seconds that are left. */
const WALK = [
  { left: 5.2, z: MIDDLE },
  { left: 3.4, z: SIDES[0] },
  { left: 1.4, z: SIDES[1] },
  { left: -Infinity, z: MIDDLE },
] as const

/**
 * To one of you, to the other one, and back between you. The same on both
 * screens, because it only depends on when it has to be done.
 */
export function pacing(leftMs: number): Point & { turn: number } {
  const { z } = WALK.find(({ left }) => leftMs / 1_000 > left)!
  return { x: PACING_X, z, turn: FACING }
}

/** Half of the sofa's width with an elbow on each side, and where they sit. */
const SOFA_HALF_WIDTH_M = 1.05
const SEATED_Y = 0.7
/** Never closer than this, in metres, however large the window is. */
const CLOSEST_CAMERA_M = 4.1
const EYE_Y = 1.45
/** Half of what the camera sees from top to bottom, one metre away. */
const HALF_VIEW_AT_ONE_M = Math.tan((35 / 2) * (Math.PI / 180))
/** The card stands beside the sofa from this width on, and below it before. */
const CARD_BESIDE_FROM_PX = 640
/** The card and its margin. See PickSheet. */
const CARD_WIDTH_PX = 336
/** A little to the left, even where the card has all the room it wants. */
const SHIFTED_LEFT_M = 0.35

/**
 * Both faces, and the pet from behind, which has all the time in the world. It
 * steps back until both of you fit into the part that the cards leave free.
 */
export function sofaView(width: number, height: number) {
  const isBeside = width >= CARD_BESIDE_FROM_PX
  const free = isBeside ? width - CARD_WIDTH_PX : width
  const fits = (SOFA_HALF_WIDTH_M * height) / (free * HALF_VIEW_AT_ONE_M)
  const away = Math.max(CLOSEST_CAMERA_M, fits)
  /** How many metres one pixel is, at the sofa. */
  const metres = (2 * away * HALF_VIEW_AT_ONE_M) / height
  // How far down the picture they sit: under tonight's step if there is no room
  // beside it, and above a card at the bottom.
  const down = !isBeside ? 0.4 : fits > CLOSEST_CAMERA_M ? 0.58 : 0.5
  const y = SEATED_Y + (down - 0.5) * height * metres
  const aside = isBeside
    ? Math.max(
        SHIFTED_LEFT_M,
        SOFA_HALF_WIDTH_M - (width / 2 - CARD_WIDTH_PX) * metres,
      )
    : 0
  return {
    // Looking to its right puts the sofa on the left.
    at: { x: 1.3, y, z: MIDDLE - aside },
    way: Math.PI / 2,
    away,
    above: EYE_Y - y,
  }
}
