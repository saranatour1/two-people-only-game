import { useMemo } from 'react'
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  LatheGeometry,
  Vector2,
} from 'three'
import type { BagSize, BottleId, FindKind } from '../../../../convex/lib/sleep'
import { Ball, Block, Rod } from '../../world/parts'
import { ClosedBox } from '../../world/items'
import { Gift } from './gifts'

/** Outlines from the floor up: how wide, and how high, in metres. */
const OUTLINES: Record<BottleId, Array<[number, number]>> = {
  can: [
    [0, 0],
    [0.026, 0],
    [0.033, 0.01],
    [0.033, 0.105],
    [0.027, 0.118],
    [0.024, 0.115],
    [0, 0.115],
  ],
  water: [
    [0, 0],
    [0.04, 0],
    [0.043, 0.01],
    [0.043, 0.17],
    [0.03, 0.225],
    [0.015, 0.265],
    [0.015, 0.29],
    [0, 0.29],
  ],
  beer: [
    [0, 0],
    [0.032, 0],
    [0.034, 0.008],
    [0.034, 0.14],
    [0.026, 0.175],
    [0.014, 0.2],
    [0.013, 0.255],
    [0, 0.255],
  ],
}
export const LOOKS: Record<
  BottleId,
  { color: string; roughness: number; metalness: number }
> = {
  can: { color: '#c23b32', roughness: 0.3, metalness: 0.75 },
  water: { color: '#5fae9c', roughness: 0.12, metalness: 0.1 },
  beer: { color: '#5a2e12', roughness: 0.12, metalness: 0.1 },
}
export const bottleShape = (id: BottleId) =>
  new LatheGeometry(
    OUTLINES[id].map(([x, y]) => new Vector2(x, y)),
    18,
  )

export function Bottle({
  id,
  at,
  tilt = 0,
}: {
  id: BottleId
  at: [number, number, number]
  tilt?: number
}) {
  const shape = useMemo(() => bottleShape(id), [id])
  return (
    <mesh geometry={shape} position={at} rotation={[tilt, 0, tilt]} castShadow>
      <meshStandardMaterial {...LOOKS[id]} />
    </mesh>
  )
}

function Gnome() {
  return (
    <group>
      <Rod at={[0, 0.02, 0]} radius={0.1} height={0.04} color="#5b7a3a" />
      <Ball
        at={[-0.04, 0.05, 0.05]}
        size={[0.035, 0.03, 0.06]}
        color="#2f2622"
      />
      <Ball
        at={[0.04, 0.05, 0.05]}
        size={[0.035, 0.03, 0.06]}
        color="#2f2622"
      />
      <Rod
        at={[0, 0.13, 0]}
        radius={0.085}
        top={0.055}
        height={0.18}
        color="#2f5f96"
        rough={0.35}
      />
      <Rod at={[0, 0.1, 0]} radius={0.087} height={0.022} color="#3a2a1c" />
      <Ball
        at={[-0.085, 0.14, 0.02]}
        size={[0.025, 0.06, 0.03]}
        color="#2f5f96"
      />
      <Ball
        at={[0.085, 0.14, 0.02]}
        size={[0.025, 0.06, 0.03]}
        color="#2f5f96"
      />
      <Ball at={[0, 0.265, 0]} size={0.062} color="#e5ab87" rough={0.4} />
      <Ball at={[0, 0.215, 0.045]} size={[0.055, 0.07, 0.03]} color="#f3f0e8" />
      <Ball at={[0, 0.265, 0.064]} size={0.017} color="#d88468" rough={0.4} />
      {[-0.024, 0.024].map((x) => (
        <Ball key={x} at={[x, 0.285, 0.055]} size={0.008} color="#1d1a18" />
      ))}
      <Rod
        at={[0, 0.385, -0.005]}
        radius={0.068}
        top={0.004}
        height={0.18}
        rotation={[-0.08, 0, 0]}
        color="#c2352b"
        rough={0.35}
      />
    </group>
  )
}

/** Something your partner found, about 30 centimetres wide. */
export function Found({ kind }: { kind: FindKind }) {
  switch (kind) {
    case 'rolls':
      return (
        <group>
          <Block
            at={[0, 0.07, 0]}
            size={[0.26, 0.14, 0.16]}
            color="#c39a66"
            scan="linen"
            round={0.03}
          />
          {[-0.07, 0, 0.07].map((x, index) => (
            <Ball
              key={x}
              at={[x, 0.155, index % 2 ? 0.02 : -0.02]}
              size={[0.05, 0.04, 0.065]}
              color="#c98a45"
              rough={0.8}
            />
          ))}
        </group>
      )
    case 'coffee':
      return (
        <group>
          <Rod
            at={[0, 0.075, 0]}
            radius={0.034}
            top={0.046}
            height={0.15}
            color="#f0ece2"
          />
          <Rod
            at={[0, 0.08, 0]}
            radius={0.0395}
            top={0.0445}
            height={0.06}
            color="#8a5a34"
          />
          <Rod
            at={[0, 0.156, 0]}
            radius={0.049}
            height={0.014}
            color="#2b2826"
          />
        </group>
      )
    case 'flower':
      return (
        <group rotation={[0, 0, 0.12]}>
          <Rod at={[0, 0.15, 0]} radius={0.006} height={0.3} color="#4f7f37" />
          <Ball
            at={[0.035, 0.12, 0]}
            size={[0.012, 0.09, 0.028]}
            color="#5f9142"
          />
          <Ball
            at={[-0.03, 0.1, 0]}
            size={[0.01, 0.075, 0.025]}
            color="#5f9142"
          />
          <Rod
            at={[0, 0.34, 0]}
            radius={0.022}
            top={0.036}
            height={0.075}
            color="#d8344a"
            rough={0.5}
          />
          <Ball at={[0, 0.31, 0]} size={[0.03, 0.028, 0.03]} color="#d8344a" />
        </group>
      )
    case 'coins':
      return (
        <group>
          {[0, 1].map((index) => (
            <group
              key={index}
              position={[index * 0.05 - 0.02, 0.008 + index * 0.01, 0]}
              rotation={[index * 0.2, 0, 0]}
            >
              <Rod
                at={[0, 0, 0]}
                radius={0.04}
                height={0.01}
                color="#d3b35a"
                metal={0.9}
                rough={0.3}
              />
              <Rod
                at={[0, 0.001, 0]}
                radius={0.027}
                height={0.011}
                color="#c9ccce"
                metal={0.9}
                rough={0.3}
              />
            </group>
          ))}
        </group>
      )
    case 'box':
      return <ClosedBox size={0.34} />
    case 'gnome':
      return <Gnome />
    default:
      return <Gift kind={kind} />
  }
}

/** Half as wide and half as deep, from the floor up, in metres. */
const SACK = [
  [0.12, 0.05, 0],
  [0.165, 0.085, 0.012],
  [0.18, 0.1, 0.07],
  [0.182, 0.1, 0.15],
  [0.186, 0.092, 0.23],
  [0.192, 0.082, 0.29],
  [0.19, 0.078, 0.31],
] as const
const ROUND = 48

/** A soft sack, open at the top, with creases where the bottles push. */
function sackShape() {
  const points: Array<number> = [0, 0, 0]
  const faces: Array<number> = []
  SACK.forEach(([wide, deep, high], ring) => {
    for (let step = 0; step < ROUND; step++) {
      const angle = (step / ROUND) * Math.PI * 2
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
      // Between a circle and a rectangle.
      const square = (value: number) =>
        Math.sign(value) * Math.abs(value) ** 0.6
      const crease =
        1 +
        0.035 * Math.sin(angle * 5 + ring * 0.9) +
        0.025 * Math.sin(angle * 11 - ring * 1.7)
      points.push(
        square(cos) * wide * crease,
        high + (ring > 3 ? 0.012 * Math.sin(angle * 3 + 1) : 0),
        square(sin) * deep * crease,
      )
      const next = (step + 1) % ROUND
      const here = 1 + ring * ROUND
      if (ring === 0) faces.push(0, here + step, here + next)
      else
        faces.push(
          here - ROUND + step,
          here + step,
          here - ROUND + next,
          here - ROUND + next,
          here + step,
          here + next,
        )
    }
  })
  const shape = new BufferGeometry()
  shape.setAttribute('position', new Float32BufferAttribute(points, 3))
  shape.setIndex(faces)
  shape.computeVertexNormals()
  return shape
}

type Neck = [id: BottleId, x: number, z: number]
/** How much wider, higher and deeper than the big one, and what sticks out. */
const BAG_LOOKS: Record<
  BagSize,
  {
    scale: [number, number, number]
    color: string
    handles: string
    necks: ReadonlyArray<Neck>
  }
> = {
  0: {
    scale: [0.72, 0.8, 0.85],
    color: '#e9e4d6',
    handles: '#d3ccba',
    necks: [
      ['beer', -0.075, 0.015],
      ['can', 0.005, -0.02],
      ['water', 0.075, 0.01],
    ],
  },
  1: {
    scale: [1, 1, 1],
    color: '#2c4f7f',
    handles: '#1d3557',
    necks: [
      ['beer', -0.11, 0.02],
      ['water', -0.045, -0.025],
      ['beer', 0.04, 0.025],
      ['can', 0.09, -0.03],
      ['water', 0.12, 0.02],
    ],
  },
  2: {
    scale: [1.4, 1.45, 1.55],
    color: '#a8372c',
    handles: '#6f221b',
    necks: [
      ['water', -0.19, 0.03],
      ['beer', -0.15, -0.055],
      ['can', -0.1, 0.06],
      ['water', -0.07, -0.02],
      ['beer', -0.015, 0.055],
      ['can', 0.005, -0.06],
      ['beer', 0.06, 0],
      ['water', 0.105, 0.055],
      ['can', 0.12, -0.05],
      ['beer', 0.19, 0.01],
    ],
  },
}

/** A carrier bag with bottle necks sticking out. */
export function BottleBag({ size }: { size: BagSize }) {
  const sack = useMemo(sackShape, [])
  const { scale, color, handles, necks } = BAG_LOOKS[size]
  // The bottles are as large as ever and lie on more of them.
  const rim = 0.31 * scale[1]
  return (
    <group>
      <group scale={scale}>
        <mesh geometry={sack} castShadow receiveShadow>
          <meshStandardMaterial
            color={color}
            roughness={0.62}
            side={DoubleSide}
          />
        </mesh>
        {/* The handles hang down over the sides. */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[0, 0.285, side * 0.092]}
            rotation={[side * 0.12, 0, Math.PI]}
            scale={[1, 1.25, 0.45]}
            castShadow
          >
            <torusGeometry args={[0.075, 0.011, 8, 24, Math.PI]} />
            <meshStandardMaterial color={handles} roughness={0.75} />
          </mesh>
        ))}
      </group>
      {necks.map(([id, x, z], index) => (
        <Bottle
          key={x}
          id={id}
          at={[x, rim - (id === 'can' ? 0.09 : 0.21), z]}
          tilt={index % 2 ? 0.12 : -0.12}
        />
      ))}
    </group>
  )
}
