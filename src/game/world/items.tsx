import { Suspense, useMemo } from 'react'
import { DoubleSide, Mesh, Vector3 } from 'three'
import type { BufferGeometry, MeshStandardMaterial, Object3D } from 'three'
import { findItem } from '../../../convex/lib/catalog'
import { featureItem } from '../features'
import { Ball, Block, Rod, Sheet, Surface } from './parts'
import { Model, castShadows, useModel } from './real'
import { sign } from './textures'

const BOX_WIDTH = 0.39

/** A real taped box. `size` is its width in metres. */
export function ClosedBox({ size = 0.42 }: { size?: number }) {
  return <Model name="box" scale={size / BOX_WIDTH} />
}

/** The same box with its top cut open and the flaps folded out. */
export function OpenBox() {
  const { scene } = useModel('box')
  const box = useMemo(() => cutOpen(scene), [scene])
  return (
    <group scale={1.25}>
      <primitive object={box} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <group
            position={[side * 0.185, 0.325, 0.03]}
            rotation={[0, 0, side * -0.7]}
          >
            <Flap at={[side * 0.09, 0, 0]} size={[0.18, 0.004, 0.5]} />
          </group>
          <group
            position={[0, 0.325, 0.03 + side * 0.255]}
            rotation={[side * 0.95, 0, 0]}
          >
            <Flap at={[0, 0, side * 0.09]} size={[0.36, 0.004, 0.18]} />
          </group>
        </group>
      ))}
    </group>
  )
}

function Flap({
  at,
  size,
}: {
  at: [number, number, number]
  size: [number, number, number]
}) {
  return (
    <Block at={at} size={size} color="#b98d62" rough={0.95} round={0.002} />
  )
}

/** The lid sags between the walls, so it starts lower there. */
const isLid = ({ x, y, z }: Vector3) =>
  y > 0.31 || (y > 0.25 && Math.abs(x) < 0.17 && Math.abs(z - 0.033) < 0.235)

/** Drops every triangle that belongs to the lid. */
function cutOpen(scene: Object3D) {
  const open = cut(scene, (at) => !isLid(at))
  open.traverse((part) => {
    if (!(part instanceof Mesh)) return
    part.material = (part.material as MeshStandardMaterial).clone()
    part.material.side = DoubleSide
  })
  return open
}

/** A copy with only the triangles that have a corner where `keeps` says so. */
function cut(scene: Object3D, keeps: (at: Vector3) => boolean) {
  const copy = castShadows(scene.clone())
  copy.updateMatrixWorld(true)
  const point = new Vector3()
  copy.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const geometry = (part.geometry as BufferGeometry).clone()
    const index = geometry.index!
    const kept: Array<number> = []
    for (let start = 0; start < index.count; start += 3) {
      const corners = [0, 1, 2].map((corner) => index.getX(start + corner))
      const stays = corners.some((corner) =>
        keeps(
          point
            .fromBufferAttribute(geometry.attributes.position, corner)
            .applyMatrix4(part.matrixWorld),
        ),
      )
      if (stays) kept.push(...corners)
    }
    geometry.setIndex(kept)
    part.geometry = geometry
  })
  return copy
}

/** The tea set was scanned in two rows. Where the middle of each thing is. */
const TEA = {
  pot: [-0.347, 0.06],
  sugar: [-0.097, 0.061],
  cup: [0.404, 0.061],
  saucer: [0.403, -0.189],
} as const
/** Between the row of plates and everything else, and half as wide as a thing. */
const ROWS = -0.08
const HALF = 0.11

/** One piece of the tea set, on its own. */
export function Tea({
  piece,
  at,
  turn = 0,
}: {
  piece: keyof typeof TEA
  at: [number, number, number]
  turn?: number
}) {
  const { scene } = useModel('tea-set')
  const [x, z] = TEA[piece]
  const thing = useMemo(
    () =>
      cut(
        scene,
        (point) => Math.abs(point.x - x) < HALF && point.z > ROWS === z > ROWS,
      ),
    [scene, x, z],
  )
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <group position={[-x, 0, -z]}>
        <primitive object={thing} />
      </group>
    </group>
  )
}

const WIDTHS = { food: 0.27, treat: 0.1, toy: 0.46 }
/** How far apart the hands are, in metres. */
export const heldWidth = (itemId: string) =>
  featureItem(itemId)?.width ?? WIDTHS[findItem(itemId)?.kind ?? 'toy']

/** What a player holds. Food comes out of its parcel, toys stay in the box. */
export function Held({ itemId }: { itemId: string }) {
  const own = featureItem(itemId)
  // Its bearer does not vanish while it loads.
  if (own)
    return (
      <Suspense>
        <own.Body />
      </Suspense>
    )
  switch (itemId) {
    case 'kibble':
      return (
        <group>
          <Block
            at={[0, 0.19, 0]}
            size={[0.28, 0.36, 0.14]}
            color="#b98d5a"
            scan="linen"
            round={0.05}
          />
          {/* The top is rolled over once and clipped. */}
          <Block
            at={[0, 0.38, 0]}
            size={[0.26, 0.05, 0.045]}
            color="#a87d4d"
            scan="linen"
            round={0.02}
          />
          <mesh position={[0, 0.2, 0.0715]}>
            <planeGeometry args={[0.2, 0.05]} />
            <meshStandardMaterial
              map={sign('KIBBLE', '#f6ecd8', '#7a3b2e')}
              roughness={0.8}
            />
          </mesh>
        </group>
      )
    case 'tuna':
      return <Tin radius={0.12} height={0.1} label="TUNA" paper="#2f6f96" />
    case 'stew':
      return (
        <group>
          <Block
            at={[0, 0.14, 0]}
            size={[0.2, 0.27, 0.06]}
            color="#b84f2d"
            rough={0.25}
            metal={0.35}
            round={0.028}
          />
          <mesh position={[0, 0.15, 0.031]}>
            <planeGeometry args={[0.16, 0.04]} />
            <meshStandardMaterial
              map={sign('CHICKEN', '#fff3df', '#8e3519')}
              roughness={0.3}
            />
          </mesh>
        </group>
      )
    case 'pate':
      return <Tin radius={0.13} height={0.065} label="PÂTÉ" paper="#c98a7a" />
    case 'raw':
      return (
        <group>
          <Model name="bowl" scale={1.1} />
          {[
            [-0.05, 0.02],
            [0.05, -0.03],
            [0.01, 0.05],
          ].map(([x, z]) => (
            <Ball
              key={x}
              at={[x, 0.08, z]}
              size={[0.055, 0.035, 0.045]}
              color="#a5423c"
              rough={0.35}
            />
          ))}
        </group>
      )
    case 'vet':
      return (
        <group>
          <Rod
            at={[0, 0.13, 0]}
            radius={0.13}
            height={0.24}
            color="#ffffff"
            map={sign('FORMULA', '#2f6da8', '#f4f4f0')}
            rough={0.4}
          />
          <Rod
            at={[0, 0.26, 0]}
            radius={0.135}
            height={0.03}
            color="#2f6da8"
            rough={0.4}
          />
        </group>
      )
    case 'cream':
      return <CreamTube />
    default:
      return <ClosedBox size={findItem(itemId) ? 0.46 : 0.42} />
  }
}

/** How big a cream tube is, in metres. */
export const TUBE = { wide: 0.062, high: 0.225, thick: 0.024 }
const PEEL = '#2f78b7'
const SHAPE = [
  [-0.031, 0.012],
  [0.031, 0.012],
  [0.031, 0.165],
  [0.013, 0.205],
  [0.013, TUBE.high],
  [-0.013, TUBE.high],
  [-0.013, 0.205],
  [-0.031, 0.165],
] as const

/** It stands on its seam, with its opening at the top. */
export function CreamTube() {
  const { wide, thick } = TUBE
  return (
    <group>
      <Sheet
        at={[0, 0, -thick / 2]}
        outline={SHAPE}
        thick={thick}
        color={PEEL}
        rough={0.3}
      />
      <Block
        at={[0, 0.008, 0]}
        size={[wide, 0.016, 0.006]}
        color="#f7efe2"
        rough={0.35}
        round={0.002}
      />
      {[1, -1].map((side) => (
        <group key={side} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
          <mesh
            position={[0, 0.09, thick / 2 + 0.0006]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <planeGeometry args={[0.14, 0.035]} />
            <meshStandardMaterial
              map={sign('SCHLABBINI', '#1f5a91', '#fff3df')}
              roughness={0.35}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** A tin with a paper label wrapped around it. */
function Tin({
  radius,
  height,
  label,
  paper,
}: {
  radius: number
  height: number
  label: string
  paper: string
}) {
  const tin = { color: '#c9ced0', rough: 0.28, metal: 0.95 }
  return (
    <group position={[0, height / 2 + 0.01, 0]} rotation={[0, 0.2, 0]}>
      <Rod at={[0, 0, 0]} radius={radius} height={height} {...tin} />
      <Rod
        at={[0, 0, 0]}
        radius={radius + 0.001}
        height={height * 0.86}
        color="#ffffff"
        map={sign(label, '#fff8ea', paper)}
        rough={0.5}
      />
      {[-1, 1].map((end) => (
        <mesh
          key={end}
          position={[0, (end * height) / 2, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[radius, 0.004, 8, 40]} />
          <Surface {...tin} />
        </mesh>
      ))}
    </group>
  )
}

export function CatTree() {
  return (
    <group>
      <Block
        at={[0, 0.03, 0]}
        size={[0.62, 0.06, 0.62]}
        color="#d9c9a8"
        scan="teddy"
      />
      {[0.45, 0.85, 1.25, 1.65].map((y, level) => (
        <group key={y}>
          <Rod
            at={[level % 2 ? 0.15 : -0.15, y - 0.2, 0]}
            radius={0.055}
            height={0.4}
            color="#c7a877"
            scan="linen"
          />
          <Block
            at={[level % 2 ? 0.08 : -0.08, y, 0]}
            size={[0.44, 0.05, 0.42]}
            color="#d9c9a8"
            scan="teddy"
          />
        </group>
      ))}
    </group>
  )
}

export function Castle() {
  return (
    <group>
      <Block
        at={[0, 0.25, 0]}
        size={[0.8, 0.5, 0.7]}
        color="#8a4f6f"
        scan="teddy"
      />
      <mesh position={[0, 0.2, 0.352]}>
        <circleGeometry args={[0.17, 24]} />
        <meshStandardMaterial color="#2a1522" />
      </mesh>
      {[-0.36, 0.36].map((x) => (
        <group key={x} position={[x, 0, 0.3]}>
          <Rod
            at={[0, 0.36, 0]}
            radius={0.12}
            height={0.72}
            color="#9a5c7f"
            scan="teddy"
          />
          <Rod
            at={[0, 0.84, 0]}
            radius={0.16}
            top={0.001}
            height={0.26}
            color="#d9a441"
          />
        </group>
      ))}
    </group>
  )
}

export function Wand() {
  return (
    <group rotation={[0, 0.6, 0]}>
      <Rod
        at={[0, 0.02, 0]}
        radius={0.012}
        height={0.7}
        rotation={[0, 0, Math.PI / 2]}
        color="#6e4a32"
      />
      <Ball at={[0.42, 0.04, 0]} size={[0.13, 0.03, 0.06]} color="#d9564a" />
      <Ball at={[0.42, 0.05, 0.06]} size={[0.11, 0.03, 0.04]} color="#e7b13d" />
    </group>
  )
}

export function Mouse() {
  return (
    <group>
      <Ball
        at={[0, 0.07, 0]}
        size={[0.09, 0.07, 0.14]}
        color="#8e979b"
        rough={0.3}
        metal={0.6}
      />
      <Ball at={[-0.05, 0.14, 0.06]} size={0.035} color="#d98a8a" />
      <Ball at={[0.05, 0.14, 0.06]} size={0.035} color="#d98a8a" />
    </group>
  )
}
