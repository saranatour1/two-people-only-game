import { RoundedBox } from '@react-three/drei'
import type { ThreeElements } from '@react-three/fiber'
import type { ReactNode } from 'react'
import type { Texture } from 'three'
import { Scanned } from './real'
import type { Scan } from './real'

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
    <RoundedBox
      args={size}
      radius={Math.min(round, Math.min(...size) / 2.05)}
      smoothness={round > 0.04 ? 4 : round > 0.012 ? 2 : 1}
      position={at}
      rotation={[tilt, turn, 0]}
      castShadow
      receiveShadow
    >
      <Surface {...look} />
      {children}
    </RoundedBox>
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
