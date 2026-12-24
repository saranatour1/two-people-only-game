import { useMemo } from 'react'
import { DoubleSide, LatheGeometry, Vector2 } from 'three'
import { sign } from '../../world/textures'

export type Spot3 = [number, number, number]

/** Something turned on a wheel, from the floor up: how wide, and how high. */
export function Turned({
  outline,
  color,
  rough = 0.15,
  opacity = 1,
}: {
  outline: ReadonlyArray<readonly [number, number]>
  color: string
  rough?: number
  opacity?: number
}) {
  const shape = useMemo(
    () => new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y))),
    [outline],
  )
  return (
    <mesh geometry={shape} castShadow>
      <meshStandardMaterial
        color={color}
        roughness={rough}
        side={DoubleSide}
        transparent={opacity < 1}
        opacity={opacity}
      />
    </mesh>
  )
}

export const Print = ({
  at,
  size,
  text,
  ink,
  paper,
  flat = false,
}: {
  at: Spot3
  size: [number, number]
  text: string
  ink: string
  paper: string
  /** Lies on top and is read from above. */
  flat?: boolean
}) => (
  <mesh position={at} rotation={[flat ? -Math.PI / 2 : 0, 0, 0]}>
    <planeGeometry args={size} />
    <meshStandardMaterial map={sign(text, ink, paper)} roughness={0.7} />
  </mesh>
)
