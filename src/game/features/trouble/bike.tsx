import { useMemo } from 'react'
import { Quaternion, Vector3 } from 'three'
import { Ball, Block, Rod, Surface } from '../../world/parts'

type Point = readonly [x: number, y: number, z: number]

const PAINT = '#2b7074'
const STEEL = { color: '#c3c8ca', metal: 0.9, rough: 0.28 }
const RUBBER = { color: '#1b1c1d', rough: 0.9 }
const LEATHER = { color: '#6b4128', rough: 0.6 }

const UP = new Vector3(0, 1, 0)

/** A straight piece of pipe between two points. */
function Pipe({
  from,
  to,
  radius = 0.016,
  ...look
}: {
  from: Point
  to: Point
  radius?: number
  color: string
  metal?: number
  rough?: number
}) {
  const { middle, spin, length } = useMemo(() => {
    const [a, b] = [new Vector3(...from), new Vector3(...to)]
    const way = b.clone().sub(a)
    return {
      middle: a.add(b).multiplyScalar(0.5),
      length: way.length(),
      spin: new Quaternion().setFromUnitVectors(UP, way.normalize()),
    }
  }, [from, to])
  return (
    <group position={middle} quaternion={spin}>
      <Rod
        at={[0, 0, 0]}
        radius={radius}
        height={length}
        sides={12}
        {...look}
      />
    </group>
  )
}

const WHEEL = 0.33
const SPOKES = Array.from({ length: 9 }, (_, index) => (index / 9) * Math.PI)

function Wheel({ z }: { z: number }) {
  return (
    <group position={[0, WHEEL + 0.018, z]} rotation={[0, Math.PI / 2, 0]}>
      <mesh castShadow>
        <torusGeometry args={[WHEEL, 0.019, 10, 48]} />
        <Surface {...RUBBER} />
      </mesh>
      <mesh castShadow>
        <torusGeometry args={[WHEEL - 0.022, 0.01, 8, 48]} />
        <Surface {...STEEL} />
      </mesh>
      {SPOKES.map((angle) => (
        <mesh key={angle} rotation={[0, 0, angle]}>
          <boxGeometry args={[0.003, WHEEL * 2 - 0.04, 0.003]} />
          <Surface {...STEEL} />
        </mesh>
      ))}
      {/* The mudguard, over the top and down the back. */}
      <mesh rotation={[0, 0, 0.45]} castShadow>
        <torusGeometry args={[WHEEL + 0.04, 0.022, 6, 32, 2.5]} />
        <Surface color={PAINT} rough={0.35} metal={0.2} />
      </mesh>
      <Rod
        at={[0, 0, 0]}
        radius={0.024}
        height={0.09}
        rotation={[Math.PI / 2, 0, 0]}
        {...STEEL}
      />
    </group>
  )
}

const REAR = -0.55
const FRONT = 0.55
const AXLE = WHEEL + 0.018
const PEDALS: Point = [0, 0.29, -0.09]
const SEAT: Point = [0, 0.8, -0.29]
const HEAD_LOW: Point = [0, 0.7, 0.4]
const HEAD_TOP: Point = [0, 0.94, 0.32]
const STEM: Point = [0, 1.06, 0.28]

/** A town bike that you can step through, facing along z. */
export function Bike() {
  const paint = { color: PAINT, rough: 0.35, metal: 0.2 }
  return (
    <group>
      <Wheel z={REAR} />
      <Wheel z={FRONT} />
      <Pipe from={PEDALS} to={SEAT} radius={0.018} {...paint} />
      <Pipe from={HEAD_LOW} to={PEDALS} radius={0.021} {...paint} />
      <Pipe
        from={[0, 0.8, 0.37]}
        to={[0, 0.46, -0.15]}
        radius={0.017}
        {...paint}
      />
      <Pipe from={HEAD_LOW} to={HEAD_TOP} radius={0.022} {...paint} />
      <Pipe from={HEAD_TOP} to={STEM} radius={0.013} {...STEEL} />
      <Pipe from={SEAT} to={[0, 0.9, -0.32]} radius={0.013} {...STEEL} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Pipe
            from={[side * 0.045, 0.7, 0.4]}
            to={[side * 0.045, AXLE, FRONT]}
            radius={0.012}
            {...paint}
          />
          <Pipe
            from={PEDALS}
            to={[side * 0.05, AXLE, REAR]}
            radius={0.01}
            {...paint}
          />
          <Pipe
            from={[side * 0.02, 0.72, -0.27]}
            to={[side * 0.05, AXLE, REAR]}
            radius={0.009}
            {...paint}
          />
          {/* Handlebars that sweep back to the hands. */}
          <Pipe
            from={STEM}
            to={[side * 0.2, 1.09, 0.3]}
            radius={0.011}
            {...STEEL}
          />
          <Pipe
            from={[side * 0.2, 1.09, 0.3]}
            to={[side * 0.29, 1.06, 0.2]}
            radius={0.017}
            {...LEATHER}
          />
          <Pipe
            from={[side * 0.05, 0.29, -0.09]}
            to={[side * 0.07, 0.29 - side * 0.15, -0.05]}
            radius={0.009}
            {...STEEL}
          />
          <Block
            at={[side * 0.12, 0.29 - side * 0.15, -0.05]}
            size={[0.09, 0.02, 0.07]}
            {...RUBBER}
          />
        </group>
      ))}
      <Block
        at={[0.06, 0.32, -0.3]}
        size={[0.02, 0.09, 0.5]}
        {...paint}
        round={0.01}
      />
      <Ball at={[0, 0.93, -0.36]} size={[0.095, 0.035, 0.09]} {...LEATHER} />
      <Ball at={[0, 0.93, -0.27]} size={[0.045, 0.028, 0.11]} {...LEATHER} />
      {/* The carrier over the back wheel. */}
      {[-0.05, 0, 0.05].map((x) => (
        <Pipe
          key={x}
          from={[x, 0.77, -0.38]}
          to={[x, 0.77, -0.76]}
          radius={0.006}
          {...STEEL}
        />
      ))}
      <Pipe
        from={[0, 0.76, -0.74]}
        to={[0, AXLE, REAR]}
        radius={0.007}
        {...STEEL}
      />
      <Ball at={[0, 0.8, 0.47]} size={0.045} color="#f4f1e2" rough={0.2} />
      <Ball at={[0, 0.68, -0.93]} size={0.025} color="#a5201c" rough={0.3} />
    </group>
  )
}

/** Walked home between your legs, with both hands on the handlebars. */
export default function PushedBike() {
  return (
    <group position={[0, -0.96, -0.32]}>
      <Bike />
    </group>
  )
}
