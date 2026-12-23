import type { ThreeElements } from '@react-three/fiber'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { Path, Shape, Vector2 } from 'three'
import type { Texture } from 'three'
import { Scanned } from './real'
import type { Scan } from './real'
import { RoundedBoxGeometry } from './rounded'

type Look = {
  color: string
  rough?: number
  metal?: number
  map?: Texture
  glow?: number
  /** Uses a scanned material, tinted with `color`. */
  scan?: Scan
}

export function Surface({
  color,
  rough = 0.7,
  metal = 0,
  map,
  glow,
  scan,
}: Look) {
  if (scan) return <Scanned scan={scan} color={color} metalness={metal} />
  const extra: Partial<ThreeElements['meshStandardMaterial']> = {}
  if (map) extra.map = map
  if (glow) Object.assign(extra, { emissive: color, emissiveIntensity: glow })
  return (
    <meshStandardMaterial
      color={color}
      roughness={rough}
      metalness={metal}
      {...extra}
    />
  )
}

/** A box with softened edges: real furniture always catches light there. */
export function Block({
  at,
  size,
  round = 0.02,
  turn = 0,
  tilt = 0,
  children,
  ...look
}: Look & {
  at: [number, number, number]
  size: [number, number, number]
  round?: number
  turn?: number
  tilt?: number
  children?: ReactNode
}) {
  return (
    <mesh position={at} rotation={[tilt, turn, 0]} castShadow receiveShadow>
      <RoundedBoxGeometry
        size={size}
        radius={Math.min(round, Math.min(...size) / 2.05)}
        corners={round > 0.04 ? 4 : round > 0.012 ? 2 : 1}
        steps={round > 0.04 ? 8 : 4}
      />
      <Surface {...look} />
      {children}
    </mesh>
  )
}

/**
 * A board of any outline, with a hole in it if it has one. It stands upright
 * and faces you, or lies flat with its outline seen from above.
 */
export function Sheet({
  at,
  outline,
  hole,
  thick,
  lies = false,
  ...look
}: Look & {
  /** The middle of its back, or of its underside. */
  at: [number, number, number]
  /** Corners, counted against the clock, to the right and up from `at`. */
  outline: ReadonlyArray<readonly [number, number]>
  hole?: ReadonlyArray<readonly [number, number]>
  thick: number
  lies?: boolean
}) {
  const shape = useMemo(() => {
    const corners = (all: ReadonlyArray<readonly [number, number]>) =>
      all.map(([x, y]) => new Vector2(x, y))
    const made = new Shape(corners(outline))
    if (hole) made.holes.push(new Path(corners(hole)))
    return made
  }, [outline, hole])
  return (
    <mesh
      position={at}
      rotation={[lies ? -Math.PI / 2 : 0, 0, 0]}
      castShadow
      receiveShadow
    >
      <extrudeGeometry args={[shape, { depth: thick, bevelEnabled: false }]} />
      <Surface {...look} />
    </mesh>
  )
}

/** A flat piece of floor, with its scan at life size. */
export function Floor({
  at,
  size: [width, depth],
  scan,
  color,
}: {
  at: [number, number, number]
  size: [number, number]
  scan: Scan
  color: string
}) {
  return (
    <Block
      at={[at[0], at[1] - 0.05, at[2]]}
      size={[width, 0.1, depth]}
      scan={scan}
      color={color}
      round={0.002}
    />
  )
}

export function Rod({
  at,
  radius,
  top = radius,
  height,
  rotation,
  sides = 24,
  ...look
}: Look & {
  at: [number, number, number]
  radius: number
  top?: number
  height: number
  rotation?: [number, number, number]
  sides?: number
}) {
  return (
    <mesh position={at} rotation={rotation} castShadow receiveShadow>
      <cylinderGeometry args={[top, radius, height, sides]} />
      <Surface {...look} />
    </mesh>
  )
}

export function Ball({
  at,
  size,
  ...look
}: Look & {
  at: [number, number, number]
  size: number | [number, number, number]
}) {
  return (
    <mesh position={at} scale={size} castShadow>
      <sphereGeometry args={[1, 24, 18]} />
      <Surface {...look} />
    </mesh>
  )
}
