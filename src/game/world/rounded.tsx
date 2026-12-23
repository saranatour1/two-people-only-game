import { useLayoutEffect, useMemo, useRef } from 'react'
import type { ExtrudeGeometry } from 'three'
import { Shape } from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Next to nothing: the edge itself does the rounding. */
const SHARP = 1e-5
/** Edges that turn less than this look round, in radians. */
const CREASE = 0.4

/**
 * A box with rounded edges, `radius` wide. It is the `RoundedBox` of drei, but
 * takes a tenth of the time: there are hundreds of them in the flat.
 */
export function RoundedBoxGeometry({
  size: [width, height, depth],
  radius,
  corners,
  steps,
}: {
  size: readonly [number, number, number]
  radius: number
  /** How many flat pieces go around the edges from front to back. */
  corners: number
  /** The same for the edges of the front and of the back. */
  steps: number
}) {
  const args = useMemo(() => {
    const { PI } = Math
    const [right, top] = [width - radius * 2, height - radius * 2]
    const shape = new Shape()
    shape.absarc(SHARP, SHARP, SHARP, -PI / 2, -PI, true)
    shape.absarc(SHARP, top + SHARP * 2, SHARP, PI, PI / 2, true)
    shape.absarc(right + SHARP * 2, top + SHARP * 2, SHARP, PI / 2, 0, true)
    shape.absarc(right + SHARP * 2, SHARP, SHARP, 0, -PI / 2, true)
    return [
      shape,
      {
        depth: depth - radius * 2,
        bevelSize: radius - SHARP,
        bevelThickness: radius,
        bevelSegments: steps,
        curveSegments: corners,
      },
    ] as const
  }, [width, height, depth, radius, corners, steps])
  const made = useRef<ExtrudeGeometry>(null)
  useLayoutEffect(() => {
    if (made.current) toCreasedNormals(made.current.center(), CREASE)
  }, [args])
  return <extrudeGeometry ref={made} args={[...args]} />
}
