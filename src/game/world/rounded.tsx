import { useLayoutEffect, useMemo, useRef } from 'react'
import type { ExtrudeGeometry } from 'three'
import { Shape } from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const INNER_EDGE = 1e-5
const CREASE_ANGLE = 0.4

export function RoundedBoxGeometry({
  size: [width, height, depth],
  radius,
  corners,
  steps,
}: {
  size: readonly [number, number, number]
  radius: number
  corners: number
  steps: number
}) {
  const args = useMemo(() => {
    const { PI } = Math
    const [right, top] = [width - radius * 2, height - radius * 2]
    const shape = new Shape()
    shape.absarc(INNER_EDGE, INNER_EDGE, INNER_EDGE, -PI / 2, -PI, true)
    shape.absarc(INNER_EDGE, top + INNER_EDGE * 2, INNER_EDGE, PI, PI / 2, true)
    shape.absarc(
      right + INNER_EDGE * 2,
      top + INNER_EDGE * 2,
      INNER_EDGE,
      PI / 2,
      0,
      true,
    )
    shape.absarc(
      right + INNER_EDGE * 2,
      INNER_EDGE,
      INNER_EDGE,
      0,
      -PI / 2,
      true,
    )
    return [
      shape,
      {
        depth: depth - radius * 2,
        bevelSize: radius - INNER_EDGE,
        bevelThickness: radius,
        bevelSegments: steps,
        curveSegments: corners,
      },
    ] as const
  }, [width, height, depth, radius, corners, steps])
  const made = useRef<ExtrudeGeometry>(null)
  useLayoutEffect(() => {
    if (made.current) toCreasedNormals(made.current.center(), CREASE_ANGLE)
  }, [args])
  return <extrudeGeometry ref={made} args={[...args]} />
}
