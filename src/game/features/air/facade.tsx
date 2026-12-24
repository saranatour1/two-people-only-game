import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  Color,
  MathUtils,
  Matrix4,
  Path,
  PerspectiveCamera,
  Shape,
  Vector3,
} from 'three'
import type { InstancedMesh, MeshBasicMaterial } from 'three'
import type { WindowIs } from '../../../../convex/lib/air'
import type { Look } from '../../../../convex/lib/look'
import { LIVING_ROOM_WINDOW } from '../../outdoors/places'
import { daylight } from '../../world/daylight'
import { Block } from '../../world/parts'
import { Person } from '../../world/person'
import { readSignal } from '../moves/moves'
import type { Signal } from '../moves/moves'
import { eyesAt, gaze } from './gaze'
import { WINDOW } from './places'
import { LivingWindow } from './window'

const { width, height } = WINDOW
/** How far the bay stands out of the wall. */
const BAY_DEPTH_M = 0.55
/** Room at its sides for the half that swings open. */
const POST_WIDTH_M = 0.16
/** The floor of the flat, from the middle of the window. */
const FLOOR = -WINDOW.y
const WOOD = '#dfe4da'
/** The room behind the window, with a lamp on while somebody is home. */
const HOME = { day: new Color('#54422e'), night: new Color('#d99a55') }
const EMPTY = { day: new Color('#171c20'), night: new Color('#07090d') }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Your living room window, from the street or from the room behind it. */
export default function Facade({
  window,
  steam,
  looksOut,
  lit,
  someone,
}: {
  window: WindowIs
  steam: number
  /** You are the one who looks out of it. */
  looksOut: boolean
  /** Somebody is home. */
  lit: boolean
  /** Whoever stands behind it. */
  someone: { look: Look; gesture?: Signal } | null
}) {
  const { x, y, z, turn } = LIVING_ROOM_WINDOW
  return (
    <>
      {looksOut && <Eyes window={window} />}
      {/* Seen from the room: its right is on the right, and the room is near. */}
      <group position={[x, y, z]} rotation={[0, turn + Math.PI, 0]}>
        {looksOut ? (
          <>
            <Inside />
            <LivingWindow window={window} steam={steam} />
            <Flowers out={0.22} />
          </>
        ) : (
          <>
            <Bay lit={lit} />
            <group position={[0, 0, -BAY_DEPTH_M]}>
              <LivingWindow window={window} steam={steam} fromOutside />
            </group>
            <Flowers out={BAY_DEPTH_M + 0.2} />
            {someone && <Someone {...someone} />}
          </>
        )}
      </group>
    </>
  )
}

const place = new Vector3()
const way = new Vector3()

/** Your eyes. They go to the window first, and out of it when it opens. */
function Eyes({ window }: { window: WindowIs }) {
  const now = useRef<{ right: number; up: number; at: Vector3 }>(null)
  useFrame(({ camera }, delta) => {
    const seconds = Math.min(delta, 0.1)
    if (!now.current) {
      const { x, y, z } = eyesAt('closed', { right: 0, up: 0 })
      // A step back into the room.
      const at = new Vector3(x, y, z)
      at.x -= Math.sin(LIVING_ROOM_WINDOW.turn) * 0.9
      at.z -= Math.cos(LIVING_ROOM_WINDOW.turn) * 0.9
      now.current = { right: 0, up: 0, at }
    }
    const { current } = now
    const ease = calm() ? 1 : 1 - Math.exp(-3.2 * seconds)
    current.right = MathUtils.lerp(current.right, gaze.right, ease)
    current.up = MathUtils.lerp(current.up, gaze.up, ease)
    const eyes = eyesAt(window, current)
    current.at.lerp(place.set(eyes.x, eyes.y, eyes.z), ease)
    camera.position.copy(current.at)
    camera.lookAt(way.copy(current.at).add(eyes.way as Vector3))
    if (camera instanceof PerspectiveCamera && camera.near !== 0.05) {
      camera.fov = 60
      camera.near = 0.05
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
  })
  return null
}

/** The wall around the window, from the room. */
function Inside() {
  const wall = useMemo(() => {
    const [w, h] = [width / 2, height / 2]
    const whole = new Shape()
      .moveTo(-5, -4)
      .lineTo(5, -4)
      .lineTo(5, 4)
      .lineTo(-5, 4)
      .closePath()
    whole.holes.push(
      new Path()
        .moveTo(-w, -h)
        .lineTo(-w, h)
        .lineTo(w, h)
        .lineTo(w, -h)
        .closePath(),
    )
    return whole
  }, [])
  return (
    <mesh position={[0, 0, 0.012]}>
      <shapeGeometry args={[wall]} />
      <meshStandardMaterial color="#d8cfbf" roughness={0.95} />
    </mesh>
  )
}

/** What carries the window out over the street. */
function Bay({ lit }: { lit: boolean }) {
  const middle = -BAY_DEPTH_M / 2
  const wide = width + POST_WIDTH_M * 2
  const room = useRef<MeshBasicMaterial>(null)
  useFrame(() => {
    const { day, night } = lit ? HOME : EMPTY
    room.current?.color.lerpColors(day, night, daylight().dark)
  })
  return (
    <group>
      <mesh position={[0, 0, -0.03]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[wide, height]} />
        <meshBasicMaterial ref={room} />
      </mesh>
      {[
        // Below it, above it, and a lid against the rain.
        [-height / 2 - 0.5, 0.94, BAY_DEPTH_M + 0.06, wide, WOOD],
        [-height / 2 - 1, 0.1, BAY_DEPTH_M + 0.14, wide + 0.12, '#c4cbbf'],
        [height / 2 + 0.12, 0.22, BAY_DEPTH_M + 0.06, wide, WOOD],
        [height / 2 + 0.28, 0.1, BAY_DEPTH_M + 0.2, wide + 0.2, '#5d626b'],
      ].map(([up, high, deep, across, color]) => (
        <Block
          key={up}
          at={[0, up as number, -(deep as number) / 2]}
          size={[across as number, high as number, deep as number]}
          color={color as string}
          rough={0.6}
        />
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[(side * wide) / 2, 0, middle]}>
          <Block
            at={[(-side * POST_WIDTH_M) / 2, 0, -BAY_DEPTH_M / 2 + 0.03]}
            size={[POST_WIDTH_M, height, 0.08]}
            color={WOOD}
            rough={0.6}
          />
          <mesh rotation={[0, (side * Math.PI) / 2, 0]}>
            <planeGeometry args={[BAY_DEPTH_M, height]} />
            <meshStandardMaterial
              color="#dbeaf0"
              transparent
              opacity={0.25}
              depthWrite={false}
              roughness={0.05}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

const PETALS = ['#b8202f', '#cf3346', '#ecdfd8', '#a81a3c', '#d0455a']
const LEAVES = ['#33582c', '#41703a', '#4d7d42']

/** Many small balls in one go: where, how big, and their colour. */
type Speck = { x: number; y: number; z: number; size: number; color: string }

function Specks({ all }: { all: Array<Speck> }) {
  const place = (mesh: InstancedMesh | null) => {
    if (!mesh) return
    const matrix = new Matrix4()
    const shade = new Color()
    all.forEach(({ x, y, z, size, color }, index) => {
      matrix.makeScale(size, size * 0.72, size).setPosition(x, y, z)
      mesh.setMatrixAt(index, matrix)
      mesh.setColorAt(index, shade.set(color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }
  return (
    <instancedMesh
      ref={place}
      args={[undefined, undefined, all.length]}
      castShadow
    >
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial roughness={0.85} flatShading />
    </instancedMesh>
  )
}

/** The same bunch on every computer. */
const GERANIUMS = Array.from({ length: 11 }, (_, plant) => {
  const middle = -0.8 + plant * 0.16
  const wild = (step: number) => Math.sin(plant * 12.9 + step * 7.7)
  const leaves = Array.from({ length: 9 }, (__, leaf) => ({
    x: middle + wild(leaf) * 0.1,
    y: 0.09 + wild(leaf + 20) * 0.04,
    z: wild(leaf + 40) * 0.09,
    size: 0.045 + Math.abs(wild(leaf + 60)) * 0.02,
    color: LEAVES[(plant + leaf) % LEAVES.length],
  }))
  // Every flower is a small round bunch on a stalk above the leaves.
  const blooms = [0, 1].flatMap((bloom) => {
    const x = middle + wild(bloom + 80) * 0.08
    const y = 0.17 + Math.abs(wild(bloom + 90)) * 0.06
    const z = wild(bloom + 100) * 0.07
    return Array.from({ length: 7 }, (__, petal) => ({
      x: x + Math.cos(petal * 0.9) * (petal ? 0.024 : 0),
      y: y + (petal ? 0 : 0.012),
      z: z + Math.sin(petal * 0.9) * (petal ? 0.024 : 0),
      size: 0.017,
      color: PETALS[(plant * 2 + bloom) % PETALS.length],
    }))
  })
  return [...leaves, ...blooms]
}).flat()

/** Geraniums, because it is a window in Germany. */
function Flowers({ out }: { out: number }) {
  return (
    <group position={[0, -height / 2 - 0.16, -out]}>
      <Block
        at={[0, 0, 0]}
        size={[width, 0.17, 0.19]}
        color="#7a4a35"
        rough={0.8}
      />
      <Specks all={GERANIUMS} />
    </group>
  )
}

/** Raised a bit, or only their hair would show above the sill. */
const STANDS_HIGHER_M = 0.6

function Someone({ look, gesture }: { look: Look; gesture?: Signal }) {
  const latest = useRef(gesture)
  latest.current = gesture
  return (
    <group position={[0.35, FLOOR + STANDS_HIGHER_M, -BAY_DEPTH_M / 2 + 0.02]}>
      <Person
        look={look}
        motion={() => ({
          x: 0,
          z: 0,
          turn: Math.PI,
          speed: 0,
          ...readSignal(latest.current),
        })}
        carrying={null}
      />
    </group>
  )
}
