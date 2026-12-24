import type { OutfitId } from '../../../../convex/lib/look'
import { Clay } from './clay'
import type { Slot } from './clay'
import { CUTS, HEAD, COAT_HEM_Y, coatAt, lineOn, listed, pullAt } from './shape'
import type { Surface } from './shape'

/** Where the ribbed edge ends, and where the collar is. */
const RIBBED_EDGES = COAT_HEM_Y + 0.065
const COLLAR = HEAD.low + 0.005
/** How thick the collar is, and how much more of it lies on the back. */
const COLLARS: Partial<Record<OutfitId, [thick: number, back: number]>> = {
  jumper: [0.026, 0],
  rollneck: [0.05, 0],
  zip: [0.045, 0.06],
  puffer: [0.056, 0],
  cosy: [0.02, 0],
}
/** How high one roll of a padded jacket is. */
const PADDED_ROLL_HEIGHT = 0.115

/** A big top that hangs over the pants. Null for whoever wears something else. */
export function coatOf(outfit: OutfitId): Clay | null {
  if (!CUTS[outfit].big) return null
  const clay = new Clay()
  const puffs = (y: number) =>
    outfit === 'puffer'
      ? 0.022 *
        Math.abs(Math.sin(((y - COAT_HEM_Y) / PADDED_ROLL_HEIGHT) * Math.PI))
      : 0
  const at: Surface = (y, angle, out = 0) => coatAt(y, angle, out + puffs(y))
  // Up the inside first and down again, so that it is closed.
  const rows: ReadonlyArray<readonly [y: number, out: number]> = [
    [COAT_HEM_Y + 0.12, -0.09],
    [COAT_HEM_Y + 0.02, -0.06],
    [COAT_HEM_Y, -0.03],
    [COAT_HEM_Y - 0.004, 0],
    [COAT_HEM_Y + 0.01, 0.012],
    ...Array.from(
      { length: 20 },
      (_, i) => [COAT_HEM_Y + 0.03 + (0.48 * i) / 19, 0.004] as const,
    ),
  ]
  clay.turned(
    rows.length,
    56,
    (up, angle) => {
      const [y, out] = rows[Math.round(up * (rows.length - 1))]
      return { at: at(y, angle, out), u: 0, v: 0, pull: pullAt(y) }
    },
    'top',
  )

  const line = (
    places: ReadonlyArray<readonly [number, number]>,
    slot?: Slot,
    w?: number,
  ) => lineOn(clay, at, places, pullAt, slot, w)
  const around = (y: number, slot?: Slot, w?: number) =>
    line(
      Array.from(
        { length: 13 },
        (_, i) => [y, (i / 12) * Math.PI * 2 - Math.PI] as const,
      ),
      slot,
      w,
    )
  const both = (draw: (side: 1 | -1) => void) => {
    draw(-1)
    draw(1)
  }

  if (outfit === 'puffer')
    for (const i of [1, 2, 3]) around(COAT_HEM_Y + PADDED_ROLL_HEIGHT * i)
  else
    for (let i = 0; i < 26; i++) {
      const angle = ((i + 0.5) / 26) * Math.PI * 2 - Math.PI
      line(
        [
          [COAT_HEM_Y + 0.012, angle],
          [RIBBED_EDGES - 0.012, angle],
        ],
        'ink',
        0.0036,
      )
    }
  if (outfit === 'zip' || outfit === 'puffer')
    line([
      [COAT_HEM_Y + 0.01, 0],
      [HEAD.low, 0],
    ])
  if (outfit === 'zip')
    both((side) => {
      line([
        [0.6, side * 0.72],
        [0.72, side * 0.5],
      ])
      line(
        [
          [0.91, side * 0.16],
          [0.8, side * 0.2],
        ],
        'stripe',
        0.007,
      )
    })
  if (outfit === 'cosy') {
    line([
      [COAT_HEM_Y + 0.01, 0],
      [0.66, 0],
      [HEAD.low, 0.62],
    ])
    line([
      [0.66, 0],
      [HEAD.low, -0.62],
    ])
    for (const y of [0.6, 0.68, 0.755])
      clay.ball(
        listed(at(y, 0.1, 0.006)),
        [0.016, 0.016, 0.01],
        'stripe',
        pullAt(y),
      )
  }
  if (outfit === 'jumper') {
    for (const y of [0.7, 0.74]) around(y, 'stripe', 0.011)
    // It falls in folds where it is too big.
    both((side) =>
      line([
        [0.62, side * 0.85],
        [0.655, side * 0.62],
      ]),
    )
  }
  if (outfit === 'rollneck')
    both((side) => {
      line([
        [0.63, side * 0.95],
        [0.68, side * 0.66],
      ])
      line([
        [0.76, side],
        [0.79, side * 0.8],
      ])
    })

  // A collar, or a hood that lies on the back.
  const [thick, back] = COLLARS[outfit]!
  const rounds = 32
  clay.tube(
    Array.from({ length: rounds + 2 }, (_, i) => {
      const angle = (i / rounds) * Math.PI * 2 - Math.PI
      const behind = back * Math.max(0, -Math.cos(angle)) ** 2
      return {
        at: listed(at(COLLAR - behind * 0.8, angle, 0.012 + behind * 0.6)),
        w: thick + behind,
      }
    }),
    'top',
    pullAt(COLLAR),
  )
  return clay
}
