import { useMemo } from 'react'
import { Vector2 } from 'three'
import { TUB } from '../../world/levels'
import { Ball, Block, Rod } from '../../world/parts'

const HALF = TUB.d / 2
/** How much longer than wide it is. */
const LENGTH_TO_WIDTH = TUB.w / TUB.d
/** From the middle of the bottom, over the edge and down to the feet. */
const OUTLINE = (
  [
    [0, 0.07],
    [0.22, 0.075],
    [0.29, 0.1],
    [0.325, 0.18],
    [0.345, 0.34],
    [0.355, 0.47],
    // The rolled edge.
    [0.362, 0.492],
    [0.378, 0.5],
    [0.394, 0.493],
    [0.4, 0.478],
    [0.394, 0.463],
    [0.376, 0.455],
    [0.362, 0.33],
    [0.335, 0.16],
    [0.28, 0.07],
    [0.2, 0.05],
    [0, 0.05],
  ] as const
).map(([out, up]) => new Vector2((out / 0.4) * HALF, up))

const BRASS = { color: '#b9935a', metal: 0.9, rough: 0.3 }

/** Cast iron with enamel on it, on four feet, as it has been since 1908. */
export function Tub() {
  const outline = useMemo(() => OUTLINE, [])
  return (
    <group>
      <Block
        at={[0.05, 0.012, 0.18]}
        size={[TUB.w + 0.35, 0.022, TUB.d + 0.62]}
        color="#7f9a97"
        rough={1}
        round={0.01}
      />
      <mesh scale={[LENGTH_TO_WIDTH, 1, 1]} castShadow receiveShadow>
        <latheGeometry args={[outline, 72]} />
        <meshStandardMaterial color="#f4f1ea" roughness={0.16} />
      </mesh>
      {[-1, 1].flatMap((right) =>
        [-1, 1].map((front) => (
          <group
            key={`${right} ${front}`}
            position={[right * 0.47, 0, front * 0.225]}
          >
            <Ball at={[0, 0.045, 0]} size={0.032} {...BRASS} />
            <Rod
              at={[0, 0.085, 0]}
              radius={0.018}
              top={0.034}
              height={0.05}
              {...BRASS}
            />
          </group>
        )),
      )}
      <Taps />
    </group>
  )
}

/** At the end by the window, with a hook for the shower. */
function Taps() {
  return (
    <group position={[TUB.w / 2 + 0.05, 0, 0]}>
      {[-0.08, 0.08].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <Rod at={[0, 0.33, 0]} radius={0.013} height={0.66} {...BRASS} />
          <Rod
            at={[0, 0.67, 0]}
            radius={0.026}
            height={0.03}
            rotation={[Math.PI / 2, 0, 0]}
            {...BRASS}
          />
        </group>
      ))}
      <Rod
        at={[0, 0.62, 0]}
        radius={0.02}
        height={0.2}
        rotation={[Math.PI / 2, 0, 0]}
        {...BRASS}
      />
      <Rod
        at={[-0.09, 0.61, 0]}
        radius={0.015}
        height={0.2}
        rotation={[0, 0, Math.PI / 2 + 0.25]}
        {...BRASS}
      />
    </group>
  )
}
