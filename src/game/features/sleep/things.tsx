import { useMemo } from 'react'
import { LatheGeometry, Vector2 } from 'three'
import type { BottleId, FindKind } from '../../../../convex/lib/sleep'
import { Ball, Block, Rod } from '../../world/parts'
import { ClosedBox } from '../../world/items'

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
  }
}

/** A blue carrier bag with bottle necks sticking out. */
export function BottleBag() {
  return (
    <group>
      <Block
        at={[0, 0.16, 0]}
        size={[0.4, 0.32, 0.22]}
        color="#2459a8"
        rough={0.45}
        round={0.05}
      />
      <Block
        at={[0, 0.315, 0]}
        size={[0.35, 0.03, 0.17]}
        color="#15305c"
        round={0.012}
      />
      {(
        [
          ['beer', -0.12, 0.03],
          ['water', -0.04, -0.03],
          ['beer', 0.05, 0.035],
          ['water', 0.12, -0.02],
        ] as const
      ).map(([id, x, z], index) => (
        <Bottle
          key={x}
          id={id}
          at={[x, 0.17, z]}
          tilt={index % 2 ? 0.1 : -0.1}
        />
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 0.31, side * 0.105]} castShadow>
          <torusGeometry args={[0.08, 0.009, 8, 20, Math.PI]} />
          <meshStandardMaterial color="#f2c230" roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}
