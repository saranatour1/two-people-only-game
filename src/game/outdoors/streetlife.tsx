import { asset } from '~/assets'
import { useFrame, useLoader } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three'
import type { Material, Texture } from 'three'
import { PictureLoader } from '../world/pictures'
import { useModel } from '../world/real'
import { Builder, shade, tint } from './builder'
import { night } from './hour'
import { KINDS, carPaint, carShape } from './car'
import type { Ranges } from './car'
import { underSnow } from './snow'
import type { Vec } from './builder'
import { chance, once } from './town'
import type { Point, Town } from './town'
import { WALKING_LIMITS } from './places'
import { parked } from './obstacles'

export type Put = readonly [x: number, z: number, turn: number, size?: number]

const UP = new Vector3(0, 1, 0)
const matrixOf = ([x, z, turn, size = 1]: Put, y = 0) =>
  new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromAxisAngle(UP, turn),
    new Vector3(size, size, size),
  )

function many(
  geometry: BufferGeometry,
  material: Material | Array<Material>,
  spots: ReadonlyArray<Put>,
  own = new Matrix4(),
) {
  for (const one of [material].flat()) underSnow(one)
  const mesh = new InstancedMesh(geometry, material, spots.length)
  spots.forEach((spot, index) =>
    mesh.setMatrixAt(index, matrixOf(spot).multiply(own)),
  )
  mesh.castShadow = mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}

const CHECKS_EVERY_S = 0.4
type Few = { mesh: InstancedMesh; own?: Matrix4 }
function useOnlyNear(
  list: ReadonlyArray<Few>,
  spots: ReadonlyArray<Put>,
  within: number,
) {
  const wait = useRef(0)
  const shown = useRef('')
  useFrame(({ camera }, delta) => {
    wait.current -= delta
    if (wait.current > 0 || within === Infinity) return
    wait.current = CHECKS_EVERY_S
    const { x, z } = camera.position
    const near = spots.filter((spot) => {
      return Math.hypot(spot[0] - x, spot[1] - z) < within
    })
    const names = near.join(';')
    if (names === shown.current && list.every(isSet)) return
    shown.current = names
    for (const { mesh, own = AS_IT_IS } of list) {
      near.forEach((spot, index) =>
        mesh.setMatrixAt(index, matrixOf(spot).multiply(own)),
      )
      mesh.count = near.length
      mesh.visible = near.length > 0
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.visible) mesh.computeBoundingSphere()
      set.add(mesh)
    }
  })
}
const AS_IT_IS = new Matrix4()
const set = new WeakSet<InstancedMesh>()
const isSet = ({ mesh }: Few) => set.has(mesh)

export function Scatter({
  name,
  spots,
  within = Infinity,
}: {
  name: string
  spots: ReadonlyArray<Put>
  within?: number
}) {
  const { scene } = useModel(name)
  const list = useMemo(() => {
    scene.updateMatrixWorld(true)
    const found: Array<Few> = []
    scene.traverse((part) => {
      const { isMesh, geometry, material, matrixWorld } = part as Mesh
      if (isMesh)
        found.push({
          mesh: many(geometry, material, spots, matrixWorld),
          own: matrixWorld,
        })
    })
    return found
  }, [scene, spots])
  useOnlyNear(list, spots, within)
  return list.map(({ mesh }) => <primitive key={mesh.uuid} object={mesh} />)
}

function LampGlass() {
  const { scene } = useModel('street-lamp')
  const glass = useMemo(() => {
    let found: MeshStandardMaterial | undefined
    scene.traverse((part) => {
      const { material } = part as Mesh
      if (
        material instanceof MeshStandardMaterial &&
        material.name.endsWith('glass')
      )
        found = material
    })
    found?.emissive.set('#ffb562')
    return found
  }, [scene])
  useFrame(() => {
    if (glass) glass.emissiveIntensity = night.value * 2.6
  })
  return null
}

const PAINTS = [
  '#d9dbdc',
  '#1d1f22',
  '#8b9094',
  '#4d5257',
  '#2b4059',
  '#7d1f1c',
  '#c9c6bd',
  '#33463c',
  '#b7bbbe',
  '#22262b',
]

const walkable = (x: number, z: number, room = 25) =>
  x > WALKING_LIMITS.minX - room &&
  x < WALKING_LIMITS.maxX + room &&
  z > WALKING_LIMITS.minZ - room &&
  z < WALKING_LIMITS.maxZ + room

const DETAILED_WITHIN_M = 45
const eye = new Vector3()
const middle = new Vector3()

function thrifty(
  mesh: InstancedMesh,
  { close, simple }: Ranges,
  isReachable: boolean,
) {
  const draw = ({ start, count }: Ranges['close']) =>
    mesh.geometry.setDrawRange(start, count)
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    const { center, radius } = mesh.boundingSphere!
    const away =
      middle.copy(center).distanceTo(camera.getWorldPosition(eye)) - radius
    draw(isReachable && away < DETAILED_WITHIN_M ? close : simple)
  }
  mesh.onBeforeShadow = () => draw(simple)
}

export function Cars({ town }: { town: Town }) {
  const meshes = once(town, 'cars', () => {
    const blocks = new Map<string, Array<Put>>()
    for (const { x, z, turn, size } of parked(town.cars)) {
      const kind = chance(x, z, 4) < 0.3 ? 'estate' : 'hatchback'
      const block = walkable(x, z)
        ? `${kind}:${Math.floor(x / 128)}:${Math.floor(z / 128)}`
        : `${kind}:far:${Math.floor(x / 640)}:${Math.floor(z / 640)}`
      const list = blocks.get(block) ?? []
      blocks.set(block, list)
      list.push([x, z, turn, size])
    }
    const paint = carPaint()
    const shapes = new Map(KINDS.map((kind) => [kind, carShape(kind)]))
    return [...blocks].map(([block, spots]) => {
      const { geometry, ranges } = shapes.get(
        block.split(':')[0] as (typeof KINDS)[number],
      )!
      const mesh = many(geometry, paint, spots)
      thrifty(mesh, ranges, !block.includes('far'))
      spots.forEach(([x, z], at) =>
        mesh.setColorAt(
          at,
          new Color(PAINTS[Math.floor(chance(x, z, 9) * PAINTS.length)]),
        ),
      )
      return mesh
    })
  })
  return meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)
}

export function away(town: Town, [x, z]: Point): number {
  let nx = 0
  let nz = 0
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2
    for (const reach of [2, 4, 7])
      if (
        town.inBuilding(
          x + Math.sin(angle) * reach,
          z + Math.cos(angle) * reach,
        )
      ) {
        nx -= Math.sin(angle) / reach
        nz -= Math.cos(angle) / reach
        break
      }
  }
  return nx || nz ? Math.atan2(nx, nz) : chance(x, z) * 6.28
}

export const CAFE_TABLES: ReadonlyArray<Put> = [
  [-39.5, 50, 0.3],
  [-43.6, 52.6, 1.4],
  [-39.8, 55, 2.2],
  [-44.4, 57.4, 0.9],
  [-40.4, 60.2, 2.9],
  [-48.2, 54.6, 1.9],
  [-48.6, 60, 0.2],
  [-44, 63, 1.2],
]
export const PLANTERS: ReadonlyArray<Put> = [
  [-36.6, 47.6, 0],
  [-51.6, 51.4, 0.5],
  [-52.4, 63.2, 0.5],
  [-39.4, 66, 0.2],
  [14, 30, 0.3],
  [-18.5, -34, 0.1],
  [20, 47.4, 0.1],
]

function parasols(tables: ReadonlyArray<Put>) {
  const cloth = new Builder()
  const cream = tint('#efe4c8')
  for (const [x, z, turn] of tables) {
    const sides = 8
    const rim = (index: number, radius: number, y: number): Vec => {
      const angle = turn + (index / sides) * Math.PI * 2
      return [x + Math.sin(angle) * radius, y, z + Math.cos(angle) * radius]
    }
    for (let i = 0; i < sides; i++) {
      const paint = shade(cream, i % 2 ? 0.94 : 1)
      const slope = [
        rim(i, 1.75, 2.3),
        rim(i + 1, 1.75, 2.3),
        [x, 2.95, z] as Vec,
      ]
      cloth.face(slope, paint)
      cloth.face([...slope].reverse(), shade(paint, 0.7))
      const hem = [
        rim(i, 1.76, 2.12),
        rim(i + 1, 1.76, 2.12),
        rim(i + 1, 1.75, 2.3),
        rim(i, 1.75, 2.3),
      ]
      cloth.face(hem, shade(paint, 0.92))
      cloth.face([...hem].reverse(), shade(paint, 0.6))
    }
    cloth.bar([x, 0, z], [x, 3, z], 0.05, tint('#8a6a48'))
    cloth.box([x, 0, z], [0.5, 0.09, 0.5], turn, tint('#4c4f50'))
  }
  return cloth
}

export function trainStop(town: Town) {
  let best = { away: Infinity, x: 0, z: 0, turn: 0 }
  for (const line of town.rails)
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1]
      const [bx, bz] = line[i]
      const length = Math.hypot(bx - ax, bz - az)
      if (length < 0.1 || Math.abs(bx - ax) < length * 0.9) continue
      for (let s = 0; s < length; s += 6) {
        const x = ax + ((bx - ax) * s) / length
        const z = az + ((bz - az) * s) / length
        const away = Math.hypot(x + 600, z - 262)
        if (away < best.away)
          best = { away, x, z, turn: -Math.atan((bz - az) / (bx - ax)) }
      }
    }
  return best
}

function works(town: Town) {
  const built = parasols(CAFE_TABLES)
  const stone = tint('#a39c90')
  for (let i = 0; i < town.edging.length; i += 4) {
    const [ax, az, bx, bz] = town.edging.slice(i, i + 4)
    const length = Math.hypot(bx - ax, bz - az)
    if (length < 0.05) continue
    built.box(
      [(ax + bx) / 2, 0, (az + bz) / 2],
      [length + 0.06, 0.16 + chance(ax, az) * 0.05, 0.34],
      -Math.atan2(bz - az, bx - ax),
      shade(stone, 0.75 + chance(bx, bz) * 0.35),
    )
  }
  const gravel = new Builder()
  const steel = tint('#8a7f76')
  const sleepers: Array<Put> = []
  for (const line of town.rails)
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1]
      const [bx, bz] = line[i]
      const length = Math.hypot(bx - ax, bz - az)
      if (length < 0.1) continue
      const [dx, dz] = [(bx - ax) / length, (bz - az) / length]
      const count = Math.ceil(length / 12)
      for (let j = 0; j < count; j++) {
        const [s0, s1] = [(j / count) * length, ((j + 1) / count) * length]
        const [mx, mz] = [ax + dx * s0, az + dz * s0]
        if (mx < -790 || mx > -240 || mz < 150 || mz > 430) continue
        for (const side of [-0.75, 0.75])
          built.bar(
            [ax + dx * s0 - dz * side, 0.24, az + dz * s0 + dx * side],
            [ax + dx * s1 - dz * side, 0.24, az + dz * s1 + dx * side],
            0.09,
            steel,
          )
        for (let s = s0; s < s1; s += 0.65)
          sleepers.push([ax + dx * s, az + dz * s, -Math.atan2(dz, dx)])
        const wide = (s: number, side: number): Vec => [
          ax + dx * s - dz * side,
          0.05,
          az + dz * s + dx * side,
        ]
        gravel.face(
          [
            wide(s0, -1.9),
            wide(s0, 1.9),
            wide(s1 + 0.4, 1.9),
            wide(s1 + 0.4, -1.9),
          ],
          tint('#ffffff'),
          ([x, , z]) => [x / 1.7, z / 1.7],
        )
      }
    }
  train(built, trainStop(town))
  return { built, sleepers, gravel }
}

function train(
  into: Builder,
  { x, z, turn }: { x: number; z: number; turn: number },
) {
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  const at = (u: number, y: number, v: number): Vec => [
    x + u * cos + v * sin,
    y,
    z - u * sin + v * cos,
  ]
  const [white, blue, yellow, glass, grey] = [
    '#eceeef',
    '#1f3f86',
    '#f0c419',
    '#14191d',
    '#4b4f53',
  ].map((hex) => tint(hex))
  const put = (u: number, y: number, v: number, size: Vec, paint = white) =>
    into.box(at(u, y, v), size, turn, paint)
  for (const [middle, front] of [
    [-14.2, -1],
    [14.2, 1],
  ] as const) {
    put(middle, 0.95, 0, [25.4, 1.05, 2.8], blue)
    put(middle, 2, 0, [25.4, 1.7, 2.8], white)
    put(middle, 3.7, 0, [25, 0.3, 2.4], grey)
    put(middle, 0.4, 0, [20, 0.55, 2.3], tint('#26282a'))
    for (const v of [-1.41, 1.41]) {
      put(middle, 2.15, v, [23.4, 1.05, 0.03], glass)
      for (const door of [-6.4, 5.4]) {
        put(middle + door, 1, v * 1.01, [2.4, 2.55, 0.03], yellow)
        for (const leaf of [-0.55, 0.55])
          put(middle + door + leaf, 1.95, v * 1.022, [0.75, 1.3, 0.03], glass)
      }
    }
    const back = middle + front * 12.7
    const tip = middle + front * 14.6
    const w = 1.4
    const nose = (
      points: ReadonlyArray<Vec>,
      paint: ReturnType<typeof tint>,
    ) => {
      into.face(points, paint)
      into.face([...points].reverse(), paint)
    }
    nose(
      [
        at(back, 3.8, -w),
        at(back, 3.8, w),
        at(tip, 1.9, w * 0.86),
        at(tip, 1.9, -w * 0.86),
      ],
      glass,
    )
    nose(
      [
        at(tip, 1.9, -w * 0.86),
        at(tip, 1.9, w * 0.86),
        at(tip, 0.6, w * 0.86),
        at(tip, 0.6, -w * 0.86),
      ],
      yellow,
    )
    for (const v of [-1, 1]) {
      nose(
        [
          at(back, 0.95, v * w),
          at(back, 3.8, v * w),
          at(tip, 1.9, v * w * 0.86),
          at(tip, 0.6, v * w * 0.86),
        ],
        blue,
      )
      put(tip, 1.35, v * 0.85, [0.12, 0.2, 0.34], tint('#fbf6df'))
    }
  }
  put(0, 0.95, 0, [3.2, 2.7, 2.3], tint('#2a2c2e'))
}

function repeating(picture: Texture, colour = false) {
  const copy = picture.clone()
  copy.wrapS = copy.wrapT = RepeatWrapping
  copy.anisotropy = 8
  if (colour) copy.colorSpace = SRGBColorSpace
  return copy
}

type Leafy = {
  at: (
    index: number,
    dice: (salt: number) => number,
  ) => readonly [x: number, y: number, z: number, size: number]
  count: number
  leaf: string
  bloom: string
  blooms: number
}

function leafCards(
  into: Builder,
  seed: number,
  { at, count, leaf, bloom, blooms }: Leafy,
) {
  for (let i = 0; i < count; i++) {
    const dice = (salt: number) => chance(seed, i, salt)
    const [x, y, z, size] = at(i, dice)
    const spin = dice(4) * 6.28
    const lean = (dice(5) - 0.5) * 1.4
    const corner = (a: number, b: number): Vec => [
      x + (Math.cos(spin) * a + Math.sin(spin) * b * lean) * size,
      y + b * size,
      z + (Math.sin(spin) * a - Math.cos(spin) * b * lean) * size,
    ]
    into.face(
      [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
      tint(dice(7) > 1 - blooms ? bloom : leaf),
      (_, index) => [index === 1 || index === 2 ? 1 : 0, index > 1 ? 1 : 0],
    )
  }
}

function greenery(planters: ReadonlyArray<Put>) {
  const leaves = new Builder()
  for (const [x, z, turn] of planters)
    leafCards(leaves, x, {
      count: 46,
      leaf: '#a9c97a',
      bloom: '#ff9fb4',
      blooms: 0.2,
      at: (_, dice) => {
        const along = (dice(1) - 0.5) * 1.05
        const across = (dice(2) - 0.5) * 0.3
        return [
          x + along * Math.cos(turn) + across * Math.sin(turn),
          0.52 + dice(6) * 0.28,
          z - along * Math.sin(turn) + across * Math.cos(turn),
          0.16 + dice(3) * 0.12,
        ]
      },
    })
  return leaves.geometry()
}

type Patch = { x: number; z: number; r: number; hollow?: number }
const SPRIGS_PER_M2 = 65
const HEATHER = {
  stem: tint('#4a5a2c'),
  blooms: ['#b9609f', '#a35592', '#cf8fb8', '#94508a', '#7f8f45'].map((hex) =>
    tint(hex),
  ),
}
function heather(patches: ReadonlyArray<Patch>) {
  const position: Array<number> = []
  const color: Array<number> = []
  for (const { x, z, r, hollow = 0 } of patches) {
    const inner = (hollow / r) ** 2
    const count = SPRIGS_PER_M2 * r * r * Math.PI * (1 - inner)
    for (let i = 0; i < count; i++) {
      const dice = (salt: number) => chance(x + z, i, salt)
      const far = Math.sqrt(inner + (1 - inner) * dice(1))
      const edge = 1 + (hollow ? 0 : 0.18) * Math.sin(dice(2) * 6.28 * 3 + x)
      const way = dice(2) * 6.28
      const [px, pz] = [
        x + Math.sin(way) * far * r * edge,
        z + Math.cos(way) * far * r * edge,
      ]
      const turn = dice(3) * 3.14
      const high = (0.2 + dice(4) * 0.18) * (1.15 - far * 0.5)
      const wide = 0.028 + dice(5) * 0.022
      const [dx, dz] = [Math.cos(turn) * wide, Math.sin(turn) * wide]
      const lean = [(dice(6) - 0.5) * 0.16, (dice(7) - 0.5) * 0.16]
      position.push(px + dx, 0.02, pz + dz, px - dx, 0.02, pz - dz)
      position.push(px + lean[0], high, pz + lean[1])
      const { stem, blooms } = HEATHER
      const bloom = shade(
        blooms[Math.floor(dice(8) ** 1.4 * blooms.length)],
        0.55 + dice(9) * 0.5,
      )
      color.push(...stem, ...shade(bloom, 0.75), ...bloom)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3))
  geometry.setAttribute(
    'normal',
    new Float32BufferAttribute(
      position.map((_, at) => (at % 3 === 1 ? 1 : 0)),
      3,
    ),
  )
  return geometry
}

const HEATHER_CELL_M = 60
const HEATHER_WITHIN_M = 95
export function Heather({ patches }: { patches: ReadonlyArray<Patch> }) {
  const cells = useMemo(() => {
    const byCell = new Map<string, Array<Patch>>()
    for (const patch of patches) {
      const cell = [patch.x, patch.z].map((at) =>
        Math.floor(at / HEATHER_CELL_M),
      )
      const list = byCell.get(cell.join()) ?? []
      byCell.set(cell.join(), [...list, patch])
    }
    const material = underSnow(
      new MeshStandardMaterial({
        vertexColors: true,
        side: DoubleSide,
        roughness: 1,
      }),
    )
    return [...byCell.values()].map((list) => {
      const mesh = new Mesh(heather(list), material)
      mesh.receiveShadow = true
      mesh.geometry.computeBoundingSphere()
      return mesh
    })
  }, [patches])
  useFrame(({ camera }) => {
    for (const mesh of cells) {
      const { center, radius } = mesh.geometry.boundingSphere!
      const away = middle.copy(center).distanceTo(camera.position) - radius
      mesh.visible = away < HEATHER_WITHIN_M
    }
  })
  return cells.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)
}

export function CafeTables({
  spots,
  within,
}: {
  spots: ReadonlyArray<Put>
  within?: number
}) {
  const cloth = useMemo(
    () =>
      many(
        parasols(spots).geometry(),
        new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
        [HERE],
      ),
    [spots],
  )
  return (
    <>
      <primitive object={cloth} />
      <Scatter name="cafe-set" spots={spots} within={within} />
    </>
  )
}

const HERE: Put = [0, 0, 0]
export function Planters({
  spots,
  within = Infinity,
}: {
  spots: ReadonlyArray<Put>
  within?: number
}) {
  const twigs = useLoader(PictureLoader, asset('/soltau/twigs.webp'))
  const isAlike = within !== Infinity
  const list = useMemo(() => {
    const leaves = new MeshStandardMaterial({
      vertexColors: true,
      color: new Color(2, 2, 2),
      map: twigs,
      alphaTest: 0.4,
      side: DoubleSide,
      roughness: 1,
    })
    return [
      {
        mesh: isAlike
          ? many(greenery([HERE]), leaves, spots)
          : many(greenery(spots), leaves, [HERE]),
      },
    ]
  }, [spots, twigs, isAlike])
  useOnlyNear(list, spots, within)
  return (
    <>
      <primitive object={list[0].mesh} />
      <Scatter name="planter" spots={spots} within={within} />
    </>
  )
}

export function Bins({
  spots,
  within = Infinity,
}: {
  spots: ReadonlyArray<Put>
  within?: number
}) {
  const list = useMemo(
    () => [
      {
        mesh: many(
          new CylinderGeometry(0.2, 0.17, 0.85, 14).translate(0, 0.43, 0),
          new MeshStandardMaterial({
            color: '#3d4a45',
            roughness: 0.5,
            metalness: 0.4,
          }),
          spots,
        ),
      },
    ],
    [spots],
  )
  useOnlyNear(list, spots, within)
  return <primitive object={list[0].mesh} />
}

export function Streetlife({ town }: { town: Town }) {
  const [stones, bumps] = useLoader(PictureLoader, [
    asset('/textures/asphalt-color.webp'),
    asset('/textures/asphalt-normal.webp'),
  ])
  const { meshes, lamps, benches, bins } = once(town, 'streets', () => {
    const { built, sleepers, gravel } = works(town)
    const paint = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
    })
    const structure = many(built.geometry(), paint, [[0, 0, 0]])
    const tie = new Builder()
    tie.box([0, 0, 0], [0.26, 0.2, 2.5], 0, tint('#7d746a'))
    const ballast = many(
      gravel.geometry(),
      new MeshStandardMaterial({
        color: new Color(2.1, 1.75, 1.5),
        map: repeating(stones, true),
        normalMap: repeating(bumps),
        normalScale: new Vector2(2.5, 2.5),
        roughness: 1,
      }),
      [[0, 0, 0]],
    )
    ballast.castShadow = false
    return {
      meshes: [structure, many(tie.geometry(), paint, sleepers), ballast],
      lamps: [
        ...(town.props.street_lamp ?? []).map(([x, z]): Put => [
          x,
          z,
          away(town, [x, z]),
        ]),
      ],
      bins: (town.props.waste_basket ?? []).map(([x, z]): Put => [x, z, 0]),
      benches: (town.props.bench ?? []).map(([x, z]): Put => [
        x,
        z,
        away(town, [x, z]),
      ]),
    }
  })
  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      <Scatter name="street-lamp" spots={lamps} />
      <LampGlass />
      <Scatter name="bench" spots={benches} />
      <Scatter name="cafe-set" spots={CAFE_TABLES} />
      <Planters spots={PLANTERS} />
      <Bins spots={bins} />
    </>
  )
}
