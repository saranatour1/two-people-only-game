import type { Look } from '../../../../convex/lib/look'
import { paletteOf } from '../../world/blob/draw'
import type { HandColors } from './drawings'

export function handsOf(look: Look): HandColors {
  const { skin, top } = paletteOf(look)
  return { skin, sleeve: top }
}
