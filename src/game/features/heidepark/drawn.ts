import { BoxGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { STANDING } from './build.ts'
import {
  kalmarStation,
  kalmarSteel,
  nachtflugStation,
  nachtflugSteel,
  wreck,
} from './coaster-scene.ts'
import {
  freifallRing,
  freifallTower,
  halts,
  karussellBase,
  karussellDeck,
  kettenfliegerBase,
  kettenfliegerPole,
  riesenradStand,
  wildwasserDock,
  windjammerStand,
} from './fairground.ts'
import { HOUSES } from './houses.ts'
import {
  BENCHES,
  BINS,
  CENTRES,
  MIDDLE,
  PARK,
  PLANTERS,
  STALL,
  STALLS,
  TERRACE,
} from './layout.ts'
import { newParts } from './parts.ts'
import type { Parts } from './parts.ts'
import { KETTENFLIEGER } from './rides.ts'
import {
  balloons,
  bunting,
  fishingDecks,
  fountains,
  gateTop,
  labelBoards,
  woodenHead,
} from './village.ts'

type At = { x: number; z: number }
type Corner = readonly [x: number, y: number, z: number]

export const BODY = { from: 0.3, to: 1.45 }
const CELL_M = 0.1
const WIDE = Math.ceil((PARK.maxX - PARK.minX + 20) / CELL_M)
const column = (x: number) => Math.floor((x - PARK.minX + 10) / CELL_M)
const row = (z: number) => Math.floor((z - PARK.minZ + 10) / CELL_M)

export class Footprint {
  readonly cells = new Map<number, string>()

  mark(name: string, x: number, z: number) {
    const key = row(z) * WIDE + column(x)
    if (!this.cells.has(key)) this.cells.set(key, name)
  }
  at = (x: number, z: number) => this.cells.get(row(z) * WIDE + column(x))

  near({ x, z }: At, reach: number) {
    const cells = Math.ceil(reach / CELL_M)
    const found = new Set<string>()
    for (let i = -cells; i <= cells; i++)
      for (let j = -cells; j <= cells; j++) {
        if (Math.hypot(i, j) * CELL_M > reach) continue
        const name = this.at(x + i * CELL_M, z + j * CELL_M)
        if (name) found.add(name)
      }
    return [...found]
  }

  *spots(): Generator<At & { name: string }> {
    for (const [key, name] of this.cells)
      yield {
        name,
        x: ((key % WIDE) + 0.5) * CELL_M + PARK.minX - 10,
        z: (Math.floor(key / WIDE) + 0.5) * CELL_M + PARK.minZ - 10,
      }
  }

  add(name: string, geometry: BufferGeometry, moved?: (at: Vector3) => void) {
    const { position } = geometry.attributes
    if (!position) return
    const index = geometry.index!
    const corner = new Vector3()
    const read = (i: number): Corner => {
      corner.fromBufferAttribute(position, index.getX(i))
      moved?.(corner)
      return [corner.x + MIDDLE.x, corner.y, corner.z + MIDDLE.z]
    }
    for (let i = 0; i < index.count; i += 3)
      this.cover(name, [read(i), read(i + 1), read(i + 2)])
  }

  private cover(name: string, triangle: ReadonlyArray<Corner>) {
    const cut = (
      ring: ReadonlyArray<Corner>,
      isIn: (y: number) => boolean,
      level: number,
    ) =>
      ring.flatMap((a, i) => {
        const b = ring[(i + 1) % ring.length]
        const kept = isIn(a[1]) ? [a] : []
        if (isIn(a[1]) === isIn(b[1])) return kept
        const share = (level - a[1]) / (b[1] - a[1])
        return [
          ...kept,
          [
            a[0] + (b[0] - a[0]) * share,
            level,
            a[2] + (b[2] - a[2]) * share,
          ] as const,
        ]
      })
    const above = cut(triangle, (y) => y > BODY.from, BODY.from)
    const ring = cut(above, (y) => y < BODY.to, BODY.to)
    const long = (p: Corner, q: Corner) => Math.hypot(p[0] - q[0], p[2] - q[2])
    const stepsFor = (metres: number) => Math.ceil(metres / (CELL_M * 0.7)) || 1
    for (let i = 2; i < ring.length; i++) {
      const corners = [ring[0], ring[i - 1], ring[i]]
      const [a, b, c] = [0, 1, 2]
        .map((n) => [n, n + 1, n + 2].map((at) => corners[at % 3]))
        .reduce((best, turn) =>
          long(turn[1], turn[2]) < long(best[1], best[2]) ? turn : best,
        )
      const away = stepsFor(Math.max(long(a, b), long(a, c)))
      const across = stepsFor(long(b, c))
      for (let m = 0; m <= away; m++)
        for (let n = 0; n <= across; n++) {
          const [u, v] = [m / away, n / across]
          this.mark(
            name,
            a[0] + u * (b[0] - a[0] + v * (c[0] - b[0])),
            a[2] + u * (b[2] - a[2] + v * (c[2] - b[2])),
          )
        }
    }
  }
}

const everywhere = () => true
const STILL: Record<string, (parts: Parts) => BufferGeometry | void> = {
  ...STANDING,
  'gate top': (parts) => gateTop(parts, []),
  fountains,
  bunting: (parts) => bunting(parts, []),
  balloons,
  labels: (parts) => void labelBoards(parts),
  head: (parts) => woodenHead(parts, []),
  deck: (parts) => fishingDecks(parts, everywhere),
  'kalmar station': kalmarStation,
  'kalmar steel': (parts) => kalmarSteel(parts, []),
  wreck,
  'nachtflug station': nachtflugStation,
  'nachtflug steel': (parts) => nachtflugSteel(parts, []),
  freifall: (parts) => freifallTower(parts, []),
  riesenrad: (parts) => riesenradStand(parts, []),
  kettenflieger: kettenfliegerBase,
  windjammer: (parts) => windjammerStand(parts, []),
  karussell: karussellBase,
  halts: (parts) => halts(parts, []),
  dock: (parts) => wildwasserDock(parts, []),
}

const standing = [
  ...HOUSES.map(({ ring: [[west, north], , [east, south]] }) => ({
    name: 'house',
    x: (west + east) / 2,
    z: (north + south) / 2,
    turn: 0,
    size: [east - west, south - north],
  })),
  ...BENCHES.map((at) => ({ name: 'bench', ...at, size: [1.165, 0.5] })),
  ...PLANTERS.map((at) => ({ name: 'planter', ...at, size: [0.91, 0.41] })),
  ...BINS.map((at) => ({ name: 'bin', ...at, turn: 0, size: [0.28, 0.28] })),
  ...TERRACE.map((at) => ({ name: 'table', ...at, size: [0.7, 1.7] })),
  ...STALLS.map(({ x, z, turn }) => ({
    name: 'stand',
    x: x - Math.sin(turn) * 0.75,
    z: z - Math.cos(turn) * 0.75,
    turn,
    size: [STALL.w, STALL.d],
  })),
]

export function drawnPark() {
  const drawn = new Footprint()
  for (const { name, x, z, turn, size } of standing) {
    const block = new BoxGeometry(size[0], 2, size[1])
    block.rotateY(turn)
    drawn.add(name, block, (at) => {
      at.add({ x: x - MIDDLE.x, y: 1, z: z - MIDDLE.z })
    })
  }
  for (const [name, put] of Object.entries(STILL)) {
    const parts = newParts()
    const extra = put(parts)
    if (extra) drawn.add(name, extra)
    for (const part of Object.values(parts))
      if (!part.empty) drawn.add(name, part.geometry())
  }
  const shifted =
    ({ x, z }: At, y = 0) =>
    (at: Vector3) =>
      void at.add({ x: x - MIDDLE.x, y, z: z - MIDDLE.z })
  const { freifall, karussell, kettenflieger } = CENTRES
  drawn.add('freifall ring', freifallRing(), shifted(freifall, 1))
  drawn.add('karussell deck', karussellDeck([]), shifted(karussell))
  drawn.add(
    'kettenflieger pole',
    kettenfliegerPole(),
    shifted(kettenflieger, KETTENFLIEGER.hub),
  )
  return drawn
}
