import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import type { BufferGeometry, Material, Object3D } from 'three'
import type { Vec } from '../../outdoors/builder'
import { rideTime } from './clock'
import {
  kalmarRow,
  kalmarSteel,
  kalmarStation,
  nachtflugRow,
  nachtflugSteel,
  nachtflugStation,
  wreck,
} from './coaster-scene'
import { seenOn, strung } from './glow'
import { frameOn } from './course'
import type { Course, Frame } from './course'
import { kalmarTrack, nachtflugTrack } from './coasters'
import {
  chair,
  freifallRing,
  freifallTower,
  gondola,
  halts,
  horse,
  karussellBase,
  karussellDeck,
  kettenfliegerBase,
  kettenfliegerPole,
  kettenfliegerTop,
  locomotive,
  raft,
  riesenradStand,
  riesenradWheel,
  ship,
  wagon,
  wildwasserDock,
  windjammerStand,
} from './fairground'
import { CENTRES, MIDDLE } from './layout'
import { newParts } from './parts'
import type { Parts } from './parts'
import {
  HEIDEBAHN,
  HEIDEBAHN_TRAINS,
  KALMAR,
  KARUSSELL,
  KETTENFLIEGER,
  NACHTFLUG,
  RIESENRAD,
  WINDJAMMER,
  chairAt,
  freifall,
  gondolaAt,
  gondolaSwing,
  heidebahn,
  horseAt,
  kalmarRide,
  karussellTurn,
  kettenflieger,
  nachtflugRide,
  raftAt,
  riesenradTurn,
  wagonAt,
  windjammer,
} from './rides'

export type Materials = Record<keyof Parts | 'steel' | 'bulb', Material>
type Bulbs = Array<Vec>
type Moving = { shape: Object3D; go: (now: number) => void }

const newFrame = (): Frame => ({ at: new Vector3(), turn: new Quaternion() })
const frame = newFrame()
const local = (at: Vector3) => at.sub({ x: MIDDLE.x, y: 0, z: MIDDLE.z })

function solid(geometry: BufferGeometry, material: Material) {
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

function many(
  geometry: BufferGeometry,
  material: Material,
  count: number,
  place: (index: number, now: number, into: Frame) => void,
): Moving {
  const shape = new InstancedMesh(geometry, material, count)
  shape.castShadow = shape.receiveShadow = true
  shape.frustumCulled = false
  const matrix = new Matrix4()
  const size = new Vector3(1, 1, 1)
  return {
    shape,
    go: (now) => {
      for (let i = 0; i < count; i++) {
        place(i, now, frame)
        shape.setMatrixAt(i, matrix.compose(local(frame.at), frame.turn, size))
      }
      shape.instanceMatrix.needsUpdate = true
    },
  }
}

const centred = (shape: Object3D, at: { x: number; z: number }, y = 0) => {
  shape.position.set(at.x - MIDDLE.x, y, at.z - MIDDLE.z)
  return shape
}

function train(
  materials: Materials,
  row: (isFirst: boolean) => BufferGeometry,
  course: () => Course,
  ride: { train: (group: number, now: number) => { metres: number } },
  car: { rows: number; row: number; nose: number },
): ReadonlyArray<Moving> {
  const [first, other] = [row(true), row(false)]
  return [0, 1].flatMap((group) => {
    const at = (index: number, now: number, into: Frame) => {
      frameOn(
        course(),
        ride.train(group, now).metres - car.nose - index * car.row,
        into,
      )
      into.at.x += MIDDLE.x
      into.at.z += MIDDLE.z
    }
    return [
      many(first, materials.gloss, 1, (_, now, into) => at(0, now, into)),
      many(other, materials.gloss, car.rows - 1, (i, now, into) =>
        at(i + 1, now, into),
      ),
    ]
  })
}

type Zone = {
  id: string
  at: { x: number; z: number }
  isSmall?: true
  still: (parts: Parts, bulbs: Bulbs) => BufferGeometry | void
  moves: (materials: Materials) => ReadonlyArray<Moving>
}
const SHOWN_WITHIN_M = { small: 190, tall: 460, perMetreUp: 5 }

const ZONES: ReadonlyArray<Zone> = [
  {
    id: 'kalmar',
    at: { x: MIDDLE.x + 60, z: MIDDLE.z - 10 },
    still: (parts, bulbs) => {
      kalmarStation(parts)
      wreck(parts)
      return kalmarSteel(parts, bulbs)
    },
    moves: (materials) =>
      train(materials, kalmarRow, kalmarTrack, kalmarRide, KALMAR),
  },
  {
    id: 'nachtflug',
    at: { x: MIDDLE.x + 60, z: MIDDLE.z - 140 },
    still: (parts, bulbs) => {
      nachtflugStation(parts)
      return nachtflugSteel(parts, bulbs)
    },
    moves: (materials) =>
      train(materials, nachtflugRow, nachtflugTrack, nachtflugRide, NACHTFLUG),
  },
  {
    id: 'freifall',
    at: CENTRES.freifall,
    still: freifallTower,
    moves: ({ gloss }) => {
      const shape = centred(solid(freifallRing(), gloss), CENTRES.freifall)
      return [
        {
          shape,
          go: (now) => {
            const { y, turned } = freifall(now)
            shape.position.y = y - 0.04
            shape.rotation.y = turned
          },
        },
      ]
    },
  },
  {
    id: 'riesenrad',
    at: CENTRES.riesenrad,
    still: riesenradStand,
    moves: ({ gloss, bulb }) => {
      const bulbs: Bulbs = []
      const shape = centred(new Group(), CENTRES.riesenrad, RIESENRAD.hub)
      shape.add(solid(riesenradWheel(bulbs), gloss), strung(bulbs, bulb))
      return [
        { shape, go: (now) => shape.rotation.set(0, 0, riesenradTurn(now)) },
        ...[0, 1, 2, 3].map((paint) =>
          many(gondola(paint), gloss, RIESENRAD.count / 4, (i, now, into) => {
            gondolaAt(i * 4 + paint, now, into.at)
            into.turn.setFromAxisAngle(AHEAD, gondolaSwing(i * 4 + paint, now))
          }),
        ),
      ]
    },
  },
  {
    id: 'kettenflieger',
    at: CENTRES.kettenflieger,
    isSmall: true,
    still: kettenfliegerBase,
    moves: ({ gloss, bulb }) => {
      const bulbs: Bulbs = []
      const spins = new Group()
      spins.add(solid(kettenfliegerTop(bulbs), gloss), strung(bulbs, bulb))
      const top = centred(new Group(), CENTRES.kettenflieger)
      top.add(spins)
      const pole = centred(
        solid(kettenfliegerPole(), gloss),
        CENTRES.kettenflieger,
      )
      const axis = new Vector3()
      return [
        {
          shape: top,
          go: (now) => {
            const { turned, lift, tilt, tiltWay } = kettenflieger(now)
            top.position.y = KETTENFLIEGER.hub + lift
            pole.position.y = KETTENFLIEGER.hub + lift
            top.quaternion.setFromAxisAngle(
              axis.set(Math.sin(tiltWay), 0, Math.cos(tiltWay)),
              tilt,
            )
            spins.rotation.y = -turned
          },
        },
        { shape: pole, go: () => undefined },
        many(chair(), gloss, KETTENFLIEGER.pairs, chairAt),
      ]
    },
  },
  {
    id: 'windjammer',
    at: CENTRES.windjammer,
    isSmall: true,
    still: windjammerStand,
    moves: ({ gloss }) => {
      const shape = centred(
        solid(ship(), gloss),
        CENTRES.windjammer,
        WINDJAMMER.hub,
      )
      return [{ shape, go: (now) => shape.rotation.set(windjammer(now), 0, 0) }]
    },
  },
  {
    id: 'karussell',
    at: CENTRES.karussell,
    isSmall: true,
    still: karussellBase,
    moves: ({ gloss, bulb }) => {
      const bulbs: Bulbs = []
      const shape = centred(new Group(), CENTRES.karussell)
      shape.add(solid(karussellDeck(bulbs), gloss), strung(bulbs, bulb))
      return [
        { shape, go: (now) => shape.rotation.set(0, -karussellTurn(now), 0) },
        many(horse(), gloss, KARUSSELL.pairs * 2, (i, now, into) =>
          horseAt(i >> 1, i % 2 === 1, now, into),
        ),
      ]
    },
  },
  {
    id: 'heidebahn',
    at: { x: MIDDLE.x - 20, z: MIDDLE.z - 20 },
    still: halts,
    moves: ({ gloss, bulb }) => {
      const bulbs: Bulbs = []
      const engine = new Group()
      engine.add(solid(locomotive(bulbs), gloss), strung(bulbs, bulb))
      const engines = HEIDEBAHN_TRAINS.map((id) =>
        id ? engine.clone() : engine,
      )
      const { loco, wagon: long, wagons } = HEIDEBAHN
      return [
        ...engines.map((shape, from) => ({
          shape,
          go: (now: number) => {
            wagonAt(heidebahn(from, now) - loco / 2, 1.5, frame)
            shape.position.copy(local(frame.at))
            shape.quaternion.copy(frame.turn)
          },
        })),
        ...Array.from({ length: wagons }, (_, index) =>
          many(wagon(index), gloss, engines.length, (from, now, into) =>
            wagonAt(
              heidebahn(from, now) - loco - 0.5 - index * long - long / 2,
              1.7,
              into,
            ),
          ),
        ),
      ]
    },
  },
  {
    id: 'wildwasser',
    at: { x: MIDDLE.x + 10, z: MIDDLE.z + 80 },
    still: wildwasserDock,
    moves: ({ gloss }) => [many(raft(), gloss, 2, raftAt)],
  },
]
const AHEAD = new Vector3(0, 0, 1)

const USED = [
  'wood',
  'gloss',
  'brick',
  'plaster',
  'tiles',
  'stone',
  'plain',
  'glass',
] as const

export function site(
  materials: Materials,
  still: (parts: Parts, bulbs: Bulbs) => BufferGeometry | void,
  bulbSize?: number,
) {
  const parts = newParts()
  const bulbs: Bulbs = []
  const extra = still(parts, bulbs)
  const group = new Group()
  if (extra) group.add(solid(extra, materials.gloss))
  for (const name of USED)
    if (!parts[name].empty)
      group.add(solid(parts[name].geometry(), materials[name]))
  if (bulbs.length) group.add(strung(bulbs, materials.bulb, bulbSize))
  return group
}

export function Rides({ materials }: { materials: Materials }) {
  const zones = useMemo(
    () =>
      ZONES.map(({ id, at, isSmall, still, moves }) => {
        const group = site(materials, still)
        const moving = moves(materials)
        for (const { shape } of moving) group.add(shape)
        const within = SHOWN_WITHIN_M[isSmall ? 'small' : 'tall']
        return { id, at, within, group, moving }
      }),
    [materials],
  )
  const shown = useRef(zones)
  shown.current = zones
  useFrame(({ camera, size }) => {
    seenOn(size.height)
    const now = rideTime()
    const eye = camera.position
    for (const { at, within, group, moving } of shown.current) {
      group.visible =
        Math.hypot(at.x - eye.x, at.z - eye.z) <
        within + eye.y * SHOWN_WITHIN_M.perMetreUp
      if (group.visible) for (const { go } of moving) go(now)
    }
  })
  useEffect(
    () => () =>
      zones.forEach(({ group }) =>
        group.traverse((one) => {
          if (one instanceof Mesh) one.geometry.dispose()
        }),
      ),
    [zones],
  )
  return zones.map(({ id, group }) => <primitive key={id} object={group} />)
}
