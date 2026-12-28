import type { Look } from '../../outdoors/houses'
import { GATEHOUSES, HUTS, offPath } from './layout.ts'
import type { House } from './layout'

type Point = readonly [x: number, z: number]
type Side = 0 | 1 | 2 | 3

const ringOf = ({ x, z, w, d }: House): Array<Point> => [
  [x - w / 2, z - d / 2],
  [x + w / 2, z - d / 2],
  [x + w / 2, z + d / 2],
  [x - w / 2, z + d / 2],
]
const middleOf = (ring: ReadonlyArray<Point>, side: Side) => {
  const [a, b] = [ring[side], ring[(side + 1) % 4]]
  return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 }
}
const EAST = 1
const sides = [0, 1, 2, 3] as const

export const HOUSES = [
  ...GATEHOUSES.map((house) => ({ house, shops: [EAST], streets: [EAST, 3] })),
  ...HUTS.map((house) => {
    const ring = ringOf(house)
    const [front] = [...sides].sort(
      (a, b) => offPath(middleOf(ring, a)) - offPath(middleOf(ring, b)),
    )
    return { house, shops: [], streets: [front] }
  }),
].map(({ house, ...rest }) => ({ ring: ringOf(house), ...rest }))

const [CAFE, SOUVENIRS] = [12, 15]
export const LOOKS: ReadonlyArray<{ x: number; z: number; look: Look }> = [
  ...GATEHOUSES.map(({ x, z }, index) => ({
    x,
    z,
    look: { shop: true, sign: index ? CAFE : SOUVENIRS, each: 2.4 },
  })),
  ...HUTS.map(({ x, z }) => ({ x, z, look: { shop: false } })),
].map(({ look, ...at }) => ({
  ...at,
  look: { ...look, wall: 'timber', floors: 1, pitch: 1.05 },
}))
