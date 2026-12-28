import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three'
import type { Material } from 'three'
import { HEAD, bodyAt, headAt } from '../../world/blob/shape'
import type { Surface } from '../../world/blob/shape'
import { inkMaterial, toon } from '../../world/blob/toon'
import { PERSON_ROOM_M, isAt } from '../../world/bodies'
import { walker } from '../../world/walker'
import { rideTime } from './clock'
import type { Frame } from './course'
import {
  FOUNTAINS,
  MIDDLE,
  PARK,
  PATHS,
  PLATFORMS,
  STALLS,
  seededDice,
} from './layout'
import {
  HEIDEBAHN,
  HEIDEBAHN_TRAINS,
  KALMAR,
  KARUSSELL,
  KETTENFLIEGER,
  NACHTFLUG,
  RIESENRAD,
  RIDES,
  WHEEL_SEAT_Y,
  chairAt,
  freifall,
  FREIFALL,
  gondolaAt,
  heidebahn,
  heidebahnRow,
  horseAt,
  kalmarRide,
  nachtflugRide,
  raftAt,
  shipSeat,
  wagonAt,
} from './rides'
import { frameOn } from './course'
import { kalmarTrack, nachtflugTrack } from './coasters'
import { CENTRES } from './layout'

const SKIN = 0
const TOP = 1
const LEGS = 2
const HAIR = 3
const DARK = 4
const SIZE = 0.76
const AROUND = 8

type Point = readonly [number, number, number]
function figure(sits: boolean) {
  const position: Array<number> = []
  const wears: Array<number> = []
  const index: Array<number> = []
  const down = sits ? 0.36 : 0
  const skin = (
    surface: Surface,
    levels: ReadonlyArray<number>,
    wear: number,
    out = 0,
    from = 0,
    to = AROUND,
  ) => {
    const first = position.length / 3
    const wide = to - from
    for (const y of levels)
      for (let i = from; i <= to; i++) {
        const at = surface(y, (i / AROUND) * Math.PI * 2, out)
        position.push(at.x, at.y - down, at.z)
        wears.push(wear)
      }
    for (let row = 1; row < levels.length; row++)
      for (let i = 0; i < wide; i++) {
        const a = first + (row - 1) * (wide + 1) + i
        const b = a + wide + 1
        index.push(a, a + 1, b, b, a + 1, b + 1)
      }
  }
  const tube = (a: Point, b: Point, r: number, wear: number) => {
    const way = new Vector3(...b).sub(new Vector3(...a)).normalize()
    const side = new Vector3(1, 0, 0)
    if (Math.abs(way.x) > 0.9) side.set(0, 1, 0)
    const over = new Vector3().crossVectors(way, side).normalize()
    side.crossVectors(over, way)
    const first = position.length / 3
    for (const [end, wide] of [
      [a, r],
      [b, r * 0.92],
    ] as const)
      for (let i = 0; i <= 6; i++) {
        const angle = (i / 6) * Math.PI * 2
        const [c, s] = [Math.cos(angle) * wide, Math.sin(angle) * wide]
        position.push(
          end[0] + side.x * c + over.x * s,
          end[1] + side.y * c + over.y * s,
          end[2] + side.z * c + over.z * s,
        )
        wears.push(wear)
      }
    for (let i = 0; i < 6; i++)
      index.push(
        first + i,
        first + i + 7,
        first + i + 1,
        first + i + 1,
        first + i + 7,
        first + i + 8,
      )
    const tip = position.length / 3
    position.push(
      b[0] + way.x * r * 0.5,
      b[1] + way.y * r * 0.5,
      b[2] + way.z * r * 0.5,
    )
    wears.push(wear)
    for (let i = 0; i < 6; i++) index.push(first + 7 + i, tip, first + 8 + i)
  }
  skin(bodyAt, [0.34, 0.45, 0.6], LEGS, 0.002)
  skin(bodyAt, [0.58, 0.78, 0.92, 1.03], TOP, 0.012)
  skin(headAt, [HEAD.low + 0.01, 1.03, 1.2, 1.44, 1.62, HEAD.top - 0.012], SKIN)
  skin(headAt, [1.42, 1.56, 1.67, HEAD.top - 0.004], HAIR, 0.035)
  skin(headAt, [1.04, 1.2, 1.44], HAIR, 0.034, 2, 6)
  const lid = position.length / 3
  position.push(0, HEAD.top + 0.03 - down, 0)
  wears.push(HAIR)
  for (let i = 0; i <= AROUND; i++) {
    const at = headAt(HEAD.top - 0.004, (i / AROUND) * Math.PI * 2, 0.035)
    position.push(at.x, at.y - down, at.z)
    wears.push(HAIR)
    if (i) index.push(lid, lid + i, lid + i + 1)
  }
  for (const side of [-1, 1]) {
    if (sits) {
      tube([side * 0.13, 0.12, 0.06], [side * 0.14, 0.1, 0.42], 0.105, LEGS)
      tube([side * 0.14, 0.12, 0.42], [side * 0.14, 0.1, 0.56], 0.1, DARK)
      tube([side * 0.26, 0.58, 0], [side * 0.2, 0.4, 0.34], 0.07, TOP)
      tube([side * 0.2, 0.4, 0.34], [side * 0.18, 0.4, 0.42], 0.06, SKIN)
    } else {
      tube([side * 0.13, 0.42, 0], [side * 0.14, 0.12, 0], 0.11, LEGS)
      tube([side * 0.14, 0.13, 0.0], [side * 0.14, 0.05, 0.05], 0.115, DARK)
      tube([side * 0.26, 0.94, 0], [side * 0.34, 0.68, 0.06], 0.07, TOP)
      tube([side * 0.34, 0.68, 0.06], [side * 0.345, 0.61, 0.08], 0.06, SKIN)
    }
    const eye = position.length / 3
    for (const [dx, dy] of [
      [-0.035, -0.055],
      [0.035, -0.055],
      [0.035, 0.055],
      [-0.035, 0.055],
    ]) {
      const angle = side * 0.36 + dx * 2.4
      const at = headAt(1.25 + dy, angle, 0.012)
      position.push(at.x, at.y - down, at.z)
      wears.push(DARK)
    }
    index.push(eye, eye + 1, eye + 2, eye, eye + 2, eye + 3)
  }
  const mouth = position.length / 3
  for (const [angle, y] of [
    [-0.14, 1.115],
    [0, 1.09],
    [0.14, 1.115],
    [0, 1.112],
  ]) {
    const at = headAt(y, angle, 0.012)
    position.push(at.x, at.y - down, at.z)
    wears.push(DARK)
  }
  index.push(mouth, mouth + 1, mouth + 3, mouth + 3, mouth + 1, mouth + 2)
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      position.map((value) => value * SIZE),
      3,
    ),
  )
  geometry.setAttribute('wears', new Float32BufferAttribute(wears, 1))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

const TONES = {
  skin: ['#f3c9a6', '#e0a980', '#c58457', '#8d5a3b', '#f6d7bd', '#6b4430'],
  top: [
    '#c94f43',
    '#3e7cb1',
    '#e5b13c',
    '#5a9367',
    '#8c5a9e',
    '#e88f5a',
    '#4a5568',
    '#d9748f',
    '#efe6d2',
  ],
  legs: ['#34425a', '#5b4a3f', '#6f7d8c', '#2d2f36', '#8b7a5e'],
  hair: [
    '#2c211d',
    '#5a3a26',
    '#a8743c',
    '#d7ae5f',
    '#7d2f22',
    '#b9b4ab',
    '#3f7f7c',
  ],
} as const
const NAMES = Object.keys(TONES) as Array<keyof typeof TONES>

type Tone = readonly [number, number, number]
const tonesOf = (count: number, salt: number) =>
  NAMES.map((name, n): [string, Array<Tone>] => [
    `${name}Tone`,
    Array.from({ length: count }, (_, i) => {
      const list = TONES[name]
      const dice = seededDice(i * 3.7 + salt, n * 5.1, 9)
      const { r, g, b } = new Color(list[Math.floor(dice * list.length)])
      return [r, g, b]
    }),
  ])

const clothes = () =>
  toon(
    {},
    {
      key: 'heidepark-crowd',
      change: (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            attribute float wears;
            ${NAMES.map((name) => `attribute vec3 ${name}Tone;`).join('\n')}
            varying vec3 vWorn;`,
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vWorn = wears < 0.5 ? skinTone : wears < 1.5 ? topTone : wears < 2.5 ? legsTone : wears < 3.5 ? hairTone : vec3( 0.018, 0.014, 0.02 );`,
          )
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying vec3 vWorn;',
          )
          .replace('#include <map_fragment>', 'diffuseColor.rgb = vWorn;')
      },
    },
  )

type Someone = (now: number, into: Frame) => boolean

function walkers(): Array<Someone> {
  const list: Array<Someone> = []
  PATHS.slice(0, 9).forEach(({ half, line }, path) => {
    const inside = line.filter(([x]) => x > PARK.minX + 38)
    const along = [0]
    for (let i = 1; i < inside.length; i++)
      along.push(
        along[i - 1] +
          Math.hypot(
            inside[i][0] - inside[i - 1][0],
            inside[i][1] - inside[i - 1][1],
          ),
      )
    const long = along.at(-1)!
    const count = Math.round(long / (path < 2 ? 13 : 24))
    for (let n = 0; n < count; n++) {
      const dice = (salt: number) => seededDice(path * 13.1, n * 3.3, salt)
      const pace = 0.75 + dice(1) * 0.5
      const starts = dice(2) * long * 2
      const aside = 0.35 + dice(3) * (half - 0.75)
      const steps = 5.4 + dice(4)
      list.push((now, into) => {
        const s = ((now / 1000) * pace + starts) % (long * 2)
        const isBack = s > long
        const metres = isBack ? long * 2 - s : s
        let i = 1
        while (i < along.length - 1 && along[i] < metres) i++
        const share = (metres - along[i - 1]) / (along[i] - along[i - 1] || 1)
        const [ax, az] = inside[i - 1]
        const [bx, bz] = inside[i]
        const turn = Math.atan2(bx - ax, bz - az) + (isBack ? Math.PI : 0)
        const [side, ahead] = [-Math.cos(turn), Math.sin(turn)]
        into.at.set(
          ax + (bx - ax) * share + side * aside,
          0,
          az + (bz - az) * share + ahead * aside,
        )
        for (const { x, z, r } of FOUNTAINS) {
          const [dx, dz] = [into.at.x - x, into.at.z - z]
          const far = Math.hypot(dx, dz)
          const room = r + 1.1 + aside * 0.4
          if (far >= room) continue
          const push = room / (far || 1)
          into.at.x = x + (far < 0.2 ? side * room : dx * push)
          into.at.z = z + (far < 0.2 ? ahead * room : dz * push)
        }
        const phase = (now / 1000) * steps * pace
        into.at.y = Math.abs(Math.sin(phase)) * 0.045
        turned.set(0.03, turn, Math.sin(phase) * 0.06)
        into.turn.setFromEuler(turned)
        return true
      })
    }
  })
  return list
}
const turned = new Euler(0, 0, 0, 'YXZ')

function standers(): Array<Someone> {
  const list: Array<Someone> = []
  const stand = (x: number, z: number, turn: number, salt: number) =>
    list.push((now, into) => {
      const t = now / 1000 + salt * 17
      into.at.set(x, Math.max(0, Math.sin(t * 2.1)) * 0.02, z)
      turned.set(
        0,
        turn + Math.sin(t * 0.35) * 0.22,
        Math.sin(t * 1.05) * 0.025,
      )
      into.turn.setFromEuler(turned)
      return true
    })
  STALLS.forEach(({ x, z, turn }, i) => {
    const front = (
      aside: number,
      ahead: number,
      turnsTo: number,
      salt: number,
    ) =>
      stand(
        x + Math.cos(turn) * aside + Math.sin(turn) * ahead,
        z - Math.sin(turn) * aside + Math.cos(turn) * ahead,
        turnsTo,
        salt,
      )
    front(0.1, -0.1, turn, i)
    if (i % 3 !== 2) front(-0.5, 2.1, turn + Math.PI, i + 30)
    if (i % 2) front(0.35, 2.25, turn + Math.PI - 0.3, i + 60)
  })
  const line = (
    x: number,
    z: number,
    count: number,
    turn: number,
    [dx, dz]: readonly [number, number],
  ) => {
    for (let i = 0; i < count; i++)
      stand(x + dx * i, z + dz * i, turn, x + i * 3)
  }
  const { kalmar, nachtflug, heidebahnWest, heidebahnEast } = PLATFORMS
  line(kalmar.x + 3.8, kalmar.z + 1.6, 5, Math.PI, [0.95, 0])
  line(nachtflug.x - 8.6, nachtflug.z + 1.6, 5, Math.PI, [0.95, 0])
  line(heidebahnWest.x - 0.4, heidebahnWest.z + 7.6, 3, -Math.PI / 2, [0, 0.9])
  line(heidebahnEast.x - 0.6, heidebahnEast.z - 9, 3, -Math.PI / 2, [0, 0.9])
  line(CENTRES.riesenrad.x + 2.5, CENTRES.riesenrad.z - 5, 3, 0, [0.85, 0])
  line(
    CENTRES.kettenflieger.x + 3.6,
    CENTRES.kettenflieger.z - 9.8,
    4,
    0.2,
    [0.9, -0.1],
  )
  line(CENTRES.freifall.x - 5.6, CENTRES.freifall.z + 7, 4, Math.PI, [0.9, 0.1])
  line(
    CENTRES.karussell.x + 8.6,
    CENTRES.karussell.z + 3,
    3,
    -Math.PI / 2,
    [0.1, 0.9],
  )
  return list
}

const UP = new Vector3(0, 1, 0)
const out = new Vector3()
const by = new Quaternion()
const push = (into: Frame, x: number, y: number, z: number) =>
  into.at.add(out.set(x, y, z).applyQuaternion(into.turn))
const world = (into: Frame) => {
  into.at.x += MIDDLE.x
  into.at.z += MIDDLE.z
}

function riders(): Array<Someone> {
  const list: Array<Someone> = []
  const ride = (id: string) => RIDES.find((one) => one.id === id)!
  const seat = (
    id: string,
    group: number,
    share: number,
    salt: number,
    place: (now: number, into: Frame) => void,
  ) => {
    const { at } = ride(id)
    list.push((now, into) => {
      const { count } = at(group, now)
      if (seededDice(count % 97, salt, 5) > share) return false
      place(now, into)
      return true
    })
  }
  for (const group of [0, 1]) {
    for (let row = 0; row < KALMAR.rows; row++)
      for (const x of [-2.5, -1.5, 1.5, 2.5])
        seat('kalmar', group, 0.8, group * 40 + row * 9 + x, (now, into) => {
          frameOn(
            kalmarTrack(),
            kalmarRide.train(group, now).metres -
              KALMAR.nose -
              row * KALMAR.row,
            into,
          )
          push(into, x * KALMAR.seat, 0.62, 0)
          world(into)
        })
    for (let row = 0; row < NACHTFLUG.rows; row++)
      for (const x of [NACHTFLUG.inner, NACHTFLUG.outer])
        seat(
          'nachtflug',
          group,
          0.75,
          group * 50 + row * 7 + x,
          (now, into) => {
            frameOn(
              nachtflugTrack(),
              nachtflugRide.train(group, now).metres -
                NACHTFLUG.nose -
                row * NACHTFLUG.row,
              into,
            )
            push(into, x, 0.06, 0)
            world(into)
          },
        )
    for (const [i, turn] of [2.1, 2.9, 3.7, 4.5].entries())
      seat('wildwasser', group, 0.8, group * 20 + i, (now, into) => {
        raftAt(group, now, into)
        into.turn.multiply(by.setFromAxisAngle(UP, turn))
        push(into, 0, 0.16, -0.92)
      })
  }
  for (const train of HEIDEBAHN_TRAINS)
    for (let row = 1; row < HEIDEBAHN.rows; row += 2)
      for (const side of [-0.38, 0.38])
        seat(
          'heidebahn',
          train,
          0.7,
          train * 60 + row * 5 + side,
          (now, into) => {
            const { back, along } = heidebahnRow(row)
            wagonAt(heidebahn(train, now) - back, 1.7, into)
            push(into, side, 0.62, along)
          },
        )
  for (let i = 1; i < FREIFALL.pairs; i += 2)
    for (const side of [-0.23, 0.23])
      seat('freifall', 0, 0.75, i * 3 + side, (now, into) => {
        const { y, turned: angle } = freifall(now)
        const turn = ((i + side) / FREIFALL.pairs) * Math.PI * 2 + angle
        into.at.set(
          CENTRES.freifall.x + Math.sin(turn) * FREIFALL.r,
          y,
          CENTRES.freifall.z + Math.cos(turn) * FREIFALL.r,
        )
        into.turn.setFromAxisAngle(UP, turn)
      })
  for (let i = 1; i < RIESENRAD.count; i++)
    for (const side of [-0.44, 0.44])
      seat('riesenrad', 0, 0.6, i * 3 + side, (now, into) => {
        gondolaAt(i, now, into.at)
        into.turn.setFromAxisAngle(UP, i % 2 ? 0 : Math.PI)
        push(into, side, WHEEL_SEAT_Y, -0.52)
      })
  for (let i = 1; i < KETTENFLIEGER.pairs; i += 2)
    for (const side of [-0.37, 0.37])
      seat('kettenflieger', 0, 0.75, i * 3 + side, (now, into) => {
        chairAt(i, now, into)
        push(into, side, 0, 0)
      })
  for (const row of [0, 3, 4, 7])
    for (const side of [0, 1] as const)
      seat('windjammer', 0, 0.8, row * 3 + side, (now, into) => {
        shipSeat(row, side, now, into)
      })
  for (let i = 1; i < KARUSSELL.pairs; i += 2)
    for (const isOuter of [true, false])
      seat('karussell', 0, 0.7, i * 2 + Number(isOuter), (now, into) => {
        horseAt(i, isOuter, now, into)
      })
  return list
}

const SHOWN_WITHIN_M = 70
const SOLID_WITHIN_M = 3
const frame: Frame = { at: new Vector3(), turn: new Quaternion() }

function group(
  someone: ReadonlyArray<Someone>,
  sits: boolean,
  salt: number,
  materials: ReadonlyArray<Material>,
) {
  const geometry = figure(sits)
  const tones = tonesOf(someone.length, salt)
  for (const [name] of tones)
    geometry.setAttribute(
      name,
      new InstancedBufferAttribute(new Float32Array(someone.length * 3), 3),
    )
  const meshes = materials.map((material) => {
    const mesh = new InstancedMesh(geometry, material, someone.length)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    return mesh
  })
  meshes[1].instanceMatrix = meshes[0].instanceMatrix
  meshes[0].castShadow = true
  const matrix = new Matrix4()
  const size = new Vector3()
  const shown: Array<number> = []
  const wear = (
    on: BufferGeometry,
    who: ReadonlyArray<number>,
    count: number,
  ) => {
    for (const [name, list] of tones) {
      const worn = on.getAttribute(name) as InstancedBufferAttribute
      for (let n = 0; n < count; n++) worn.setXYZ(n, ...list[who[n]])
      worn.needsUpdate = true
    }
  }
  return {
    meshes,
    go: (now: number, eye: Vector3) => {
      let count = 0
      let isNew = false
      someone.forEach((place, i) => {
        if (!place(now, frame) || frame.at.distanceTo(eye) > SHOWN_WITHIN_M)
          return
        if (
          !sits &&
          Math.hypot(frame.at.x - walker.x, frame.at.z - walker.z) <
            SOLID_WITHIN_M
        )
          isAt(place, frame.at, PERSON_ROOM_M)
        const tall = 0.86 + seededDice(i, salt, 2) * 0.24
        size.set(tall * (0.96 + seededDice(i, salt, 3) * 0.1), tall, tall)
        frame.at.x -= MIDDLE.x
        frame.at.z -= MIDDLE.z
        meshes[0].setMatrixAt(count, matrix.compose(frame.at, frame.turn, size))
        isNew ||= shown[count] !== i
        shown[count++] = i
      })
      for (const mesh of meshes) mesh.count = count
      meshes[0].instanceMatrix.needsUpdate = true
      if (isNew) wear(geometry, shown, count)
    },
  }
}

export function Crowd() {
  const groups = useMemo(() => {
    const materials = [clothes(), inkMaterial(0.011)]
    return [
      group([...walkers(), ...standers()], false, 3, materials),
      group(riders(), true, 11, materials),
    ]
  }, [])
  useEffect(
    () => () => groups.forEach(({ meshes }) => meshes[0].geometry.dispose()),
    [groups],
  )
  useFrame(({ camera }) => {
    const now = rideTime()
    for (const { go } of groups) go(now, camera.position)
  })
  return groups.flatMap(({ meshes }, i) =>
    meshes.map((mesh, n) => <primitive key={`${i} ${n}`} object={mesh} />),
  )
}
