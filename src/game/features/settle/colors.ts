import type { Look } from '../../../../convex/lib/look'
import { paletteOf } from '../../world/blob/draw'
import type { HandColors } from './drawings'

/** Their hands look like the ones they have in the flat. */
export function handsOf(look: Look): HandColors {
  const { skin, top } = paletteOf(look)
  return { skin, sleeve: top }
}
