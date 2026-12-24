type Point = { x: number; z: number }

/** How far in front of somebody's feet a pillow lands, in metres. */
const LANDS_SHORT_BY_M = 0.75
/** How far it flies when there is nobody to miss. */
const FLIES_WITHOUT_TARGET_M = 2.4

/**
 * Where a thrown pillow lands: short of the partner, and never where nobody
 * could pick it up again. In doubt it drops in front of whoever threw it.
 */
export function landing(
  from: Point & { turn: number },
  partner: Point | null,
  blocked: (x: number, z: number) => boolean,
): Point {
  const [x, z] = partner
    ? [partner.x - from.x, partner.z - from.z]
    : [Math.sin(from.turn), Math.cos(from.turn)]
  const far = Math.hypot(x, z) || 1
  const goal = partner
    ? Math.max(0, far - LANDS_SHORT_BY_M)
    : FLIES_WITHOUT_TARGET_M
  for (let gone = goal; gone > 0; gone -= 0.2) {
    const at = { x: from.x + (x / far) * gone, z: from.z + (z / far) * gone }
    if (!blocked(at.x, at.z)) return at
  }
  return { x: from.x, z: from.z }
}
