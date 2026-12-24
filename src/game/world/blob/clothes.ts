import { Color, Float32BufferAttribute, Group, Mesh, Vector3 } from 'three'
import type { Material } from 'three'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look, OutfitId } from '../../../../convex/lib/look'
import { Clay } from './clay'
import type { Pull } from './clay'
import { drawClothes, paletteOf } from './draw'
import { CUTS, PICTURE } from './shape'
import { inkMaterial, toon } from './toon'

const { low: BOTTOM, waist: WAIST, collar: COLLAR, high: TALLEST } = PICTURE

/** Half as wide as clothes are at a height, on the picture of them. */
function widthAt(y: number) {
  const [belly, wide] = [0.8, 0.372]
  const [span, power] = y > belly ? [1.66 - belly, 2.5] : [belly - BOTTOM, 2.8]
  const off = Math.min(1, Math.abs(y - belly) / span)
  return wide * (1 - off ** power) ** (1 / power)
}
/** Skirts and coats: how far they flare out below the waist. */
const SKIRT_FLARE: Partial<Record<OutfitId, number>> = {
  dress: 0.075,
  raincoat: 0.055,
  cardigan: 0.05,
}

/** How much smaller clothes are than they are on their picture, and flat. */
const SCALE_ON_HANGER = [0.62, 0.76, 0.24] as const
/** The outline of something this small. */
const SMALL_OUTLINE = 0.007
/** Where the hanger holds them, in metres above their own floor. */
export const HANGER_HOLDS_AT = (COLLAR - 0.02) * SCALE_ON_HANGER[1]

/** Nothing pulls at clothes that nobody wears. */
const NO_PULL: Pull = []
/** From here up, shoulders slope towards the hook. */
const SHOULDERS_SLOPE_FROM = 0.98
const NECK = 0.12
/** Where trousers part, and where they end. */
const CROTCH = 0.56
const ENDS = {
  long: 0.2,
  short: 0.42,
  wide: 0.2,
  cargo: 0.2,
  baggy: 0.36,
}

/** An outfit as it hangs in the closet, without anybody in it. */
function clothesOf(outfit: OutfitId) {
  const body = new Clay()
  const limbs = new Clay()
  if (outfit === 'scarf') {
    // Over the bar, with one end longer than the other.
    const drop = [0.5, 0.66, 0.82, 0.98, 1.08, 1.13, 1.08, 0.96, 0.78, 0.62]
    limbs.tube(
      drop.map((y, i) => ({
        at: [0.05 - i * 0.011, y, 0.13 * Math.sin((i / 9 - 0.5) * Math.PI)],
        w: 0.085,
        d: 0.045,
        slot: i % 3 === 1 ? 'stripe' : 'top',
      })),
      'top',
      NO_PULL,
    )
    return { body, limbs }
  }
  const { legs, sleeves } = CUTS[outfit]
  const from = legs === 'none' ? BOTTOM : CROTCH
  const flare = SKIRT_FLARE[outfit] ?? 0
  const rows = 26
  body.turned(rows, 48, (up, angle) => {
    const y = from + (COLLAR - from) * up
    const low = Math.max(0, (WAIST + 0.1 - y) / (WAIST + 0.1 - BOTTOM))
    const slope = Math.max(
      0,
      (y - SHOULDERS_SLOPE_FROM) / (COLLAR - SHOULDERS_SLOPE_FROM),
    )
    const wide = widthAt(Math.max(y, 0.6)) + flare * low
    const w = wide + (NECK - wide) * slope ** 1.2
    // Loose cloth falls in folds, deeper towards the hem.
    const fold = 1 + Math.sin(angle * 9) * 0.05 * (low + 0.25) * (1 - slope)
    return {
      at: new Vector3(Math.sin(angle) * w, y, Math.cos(angle) * w * fold),
      u: angle / (Math.PI * 2) + 0.5,
      v: (y - BOTTOM) / (TALLEST - BOTTOM),
      pull: NO_PULL,
    }
  })
  for (const side of [-1, 1]) {
    if (sleeves !== 'none') {
      const steps = sleeves === 'long' ? 9 : 4
      limbs.tube(
        Array.from({ length: steps + 1 }, (_, i) => ({
          at: [
            side * (0.31 + 0.1 * Math.sin((Math.min(i, 5) / 5) * 1.5)),
            1.0 - i * 0.045,
            0.02,
          ] as const,
          w: 0.066,
          d: 0.12,
          slot: outfit === 'stripes' && i % 4 > 1 ? 'stripe' : 'top',
        })),
        'top',
        NO_PULL,
      )
    }
    if (legs !== 'none')
      limbs.tube(
        [CROTCH + 0.1, 0.5, 0.36, 0.2]
          .map((y) => Math.max(y, ENDS[legs]))
          .filter((y, i, all) => y !== all[i - 1])
          .map((y) => ({ at: [side * 0.17, y, 0], w: 0.15, d: 0.24 })),
        'bottom',
        NO_PULL,
      )
  }
  if (outfit === 'hoodie')
    limbs.ball([0, COLLAR + 0.01, -0.12], [0.17, 0.09, 0.2], 'top', NO_PULL)
  return { body, limbs }
}

/** The colors of clothes, which is all that matters about whoever owns them. */
export type Dye = Pick<Look, 'top' | 'bottom'>

/** Clothes for the closet, with their front towards +z. */
export function makeClothes(outfit: OutfitId, dye: Dye) {
  const look: Look = { ...inOriginalColors('sprout', outfit), ...dye }
  const colors = paletteOf(look)
  // Where a neck would show, you look inside them.
  colors.skin = `#${new Color(colors.top).multiplyScalar(0.45).getHexString()}`
  const { body, limbs } = clothesOf(outfit)
  const ink = inkMaterial(SMALL_OUTLINE)
  const drawn = toon()
  const plainCloth = toon({ vertexColors: true })
  const clothes = new Group()
  const add = (clay: Clay, material: Material) => {
    if (!clay.slots.length) return
    const geometry = clay.geometry(() => 0).scale(...SCALE_ON_HANGER)
    if (material === plainCloth) {
      const tints = new Float32BufferAttribute(clay.slots.length * 3, 3)
      const color = new Color()
      clay.slots.forEach((slot, i) => {
        color.set(colors[slot])
        tints.setXYZ(i, color.r, color.g, color.b)
      })
      geometry.setAttribute('color', tints)
    }
    for (const one of [material, ink]) {
      const mesh = new Mesh(geometry, one)
      mesh.castShadow = mesh.receiveShadow = one !== ink
      clothes.add(mesh)
    }
  }
  if (body.slots.length) drawn.map = drawClothes(look, colors)
  add(body, drawn)
  add(limbs, plainCloth)
  return {
    clothes,
    dispose() {
      clothes.children.forEach((mesh) => (mesh as Mesh).geometry.dispose())
      drawn.map?.dispose()
      for (const material of [ink, drawn, plainCloth]) material.dispose()
    },
  }
}

/** A pair of shoes, small enough for five on a shelf, standing on its own floor with the toes towards +z. */
export function makeShoes(color: string) {
  const clay = new Clay()
  for (const side of [-1, 1])
    clay.tube(
      [
        { at: [side * 0.11, 0.075, -0.045], w: 0.082, d: 0.07 },
        { at: [side * 0.11, 0.08, 0.02], w: 0.094, d: 0.076 },
        { at: [side * 0.11, 0.074, 0.1], w: 0.102, d: 0.07 },
        { at: [side * 0.11, 0.066, 0.155], w: 0.09, d: 0.062 },
      ],
      'shoes',
      NO_PULL,
    )
  const ink = inkMaterial(SMALL_OUTLINE)
  const cloth = toon({ color })
  const geometry = clay.geometry(() => 0).scale(0.58, 0.58, 0.58)
  const shoes = new Group()
  for (const material of [cloth, ink]) {
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = material !== ink
    shoes.add(mesh)
  }
  return {
    shoes,
    dispose() {
      geometry.dispose()
      for (const material of [ink, cloth]) material.dispose()
    },
  }
}
