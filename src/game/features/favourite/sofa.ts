import type { Point } from '../../world/path'

const PACING_X = 1.85
const SIDES = [1.9, 2.7] as const
const MIDDLE = 2.3
const FACING = -Math.PI / 2

const WALK = [
  { left: 5.2, z: MIDDLE },
  { left: 3.4, z: SIDES[0] },
  { left: 1.4, z: SIDES[1] },
  { left: -Infinity, z: MIDDLE },
] as const

export function pacing(leftMs: number): Point & { turn: number } {
  const { z } = WALK.find(({ left }) => leftMs / 1_000 > left)!
  return { x: PACING_X, z, turn: FACING }
}

const SOFA_HALF_WIDTH_M = 1.05
const SEATED_Y = 0.7
const CLOSEST_CAMERA_M = 4.1
const EYE_Y = 1.45
const HALF_VIEW_AT_ONE_M = Math.tan((35 / 2) * (Math.PI / 180))
const CARD_BESIDE_FROM_PX = 640
const CARD_WIDTH_PX = 336
const SHIFTED_LEFT_M = 0.35

export function sofaView(width: number, height: number) {
  const isBeside = width >= CARD_BESIDE_FROM_PX
  const free = isBeside ? width - CARD_WIDTH_PX : width
  const fits = (SOFA_HALF_WIDTH_M * height) / (free * HALF_VIEW_AT_ONE_M)
  const away = Math.max(CLOSEST_CAMERA_M, fits)
  const metres = (2 * away * HALF_VIEW_AT_ONE_M) / height
  const down = !isBeside ? 0.4 : fits > CLOSEST_CAMERA_M ? 0.58 : 0.5
  const y = SEATED_Y + (down - 0.5) * height * metres
  const aside = isBeside
    ? Math.max(
        SHIFTED_LEFT_M,
        SOFA_HALF_WIDTH_M - (width / 2 - CARD_WIDTH_PX) * metres,
      )
    : 0
  return {
    at: { x: 1.3, y, z: MIDDLE - aside },
    way: Math.PI / 2,
    away,
    above: EYE_Y - y,
  }
}
