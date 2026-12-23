import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { DoubleSide, LatheGeometry, Vector2 } from 'three'
import type { PieceId } from '../../../../convex/lib/trash'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'

type Spot3 = [number, number, number]

/** Something turned on a wheel, from the floor up: how wide, and how high. */
function Turned({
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

const Print = ({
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

const JAR = [
  [0, 0],
  [0.055, 0],
  [0.06, 0.015],
  [0.06, 0.12],
  [0.046, 0.145],
  [0.046, 0.165],
] as const
const TUMBLER = [
  [0, 0.012],
  [0.042, 0.012],
  [0.042, 0],
  [0.058, 0.17],
  [0.053, 0.17],
  [0.039, 0.02],
] as const
const WINE = [
  [0, 0],
  [0.048, 0],
  [0.05, 0.01],
  [0.05, 0.2],
  [0.04, 0.235],
  [0.018, 0.27],
  [0.017, 0.35],
  [0.021, 0.352],
  [0.021, 0.365],
  [0, 0.365],
] as const
const POT = [
  [0, 0],
  [0.042, 0],
  [0.058, 0.11],
  [0.064, 0.112],
  [0.064, 0.118],
  [0.055, 0.116],
  [0.04, 0.02],
] as const
const FILTER = [
  [0.02, 0],
  [0.05, 0.05],
  [0.085, 0.12],
] as const
const SHELL = [
  [0, 0],
  [0.022, 0.006],
  [0.036, 0.022],
  [0.04, 0.042],
] as const

const SHAPES: Record<PieceId, () => ReactNode> = {
  pizza: () => (
    <>
      <Block
        at={[0, 0.02, 0]}
        size={[0.34, 0.04, 0.34]}
        color="#d9bd92"
        rough={0.9}
        round={0.004}
      />
      <Print
        at={[0, 0.0415, -0.03]}
        size={[0.26, 0.065]}
        text="PIZZA"
        ink="#b5321f"
        paper="#d9bd92"
        flat
      />
      {/* It has seen pizza. */}
      {[
        [0.07, 0.08, 0.05],
        [-0.08, 0.1, 0.035],
        [0.11, 0.02, 0.025],
      ].map(([x, z, size]) => (
        <Rod
          key={x}
          at={[x, 0.0405, z]}
          radius={size}
          height={0.002}
          color="#9a6a2c"
          rough={0.25}
        />
      ))}
    </>
  ),
  receipt: () => (
    <group rotation={[0, 0.3, 0]}>
      {/* Nobody has ever got a short one. */}
      {[0, 1, 2, 3].map((fold) => (
        <group
          key={fold}
          position={[0, 0.03, fold * 0.075 - 0.11]}
          rotation={[fold % 2 ? 0.6 : -0.6, 0, 0]}
        >
          <Block
            at={[0, 0, 0]}
            size={[0.11, 0.003, 0.09]}
            color="#fbfaf5"
            rough={0.4}
            round={0.001}
          />
          {[-0.025, 0, 0.025].map((z) => (
            <Block
              key={z}
              at={[-0.01, 0.002, z]}
              size={[0.07, 0.002, 0.006]}
              color="#77797c"
              round={0.001}
            />
          ))}
        </group>
      ))}
    </group>
  ),
  mug: () => (
    <group position={[0, 0.055, 0]} rotation={[0, 0, 1.45]}>
      <group position={[0, -0.07, 0]}>
        <Turned outline={MUG} color="#c9573f" rough={0.3} />
      </group>
      <mesh position={[0.055, 0, 0]} castShadow>
        <torusGeometry args={[0.032, 0.009, 10, 20, Math.PI * 1.1]} />
        <meshStandardMaterial color="#c9573f" roughness={0.3} />
      </mesh>
      {/* What broke off. */}
      <Block
        at={[-0.05, 0.12, 0.05]}
        size={[0.012, 0.05, 0.04]}
        color="#f1e6d6"
        rough={0.4}
        turn={0.6}
      />
      <Block
        at={[-0.05, 0.13, -0.04]}
        size={[0.012, 0.03, 0.045]}
        color="#c9573f"
        rough={0.3}
        turn={-0.5}
      />
    </group>
  ),
  tumbler: () => <Turned outline={TUMBLER} color="#cfe3e6" opacity={0.55} />,
  toothbrush: () => (
    <group position={[0, 0.012, 0]}>
      <Block
        at={[0, 0, 0]}
        size={[0.26, 0.016, 0.02]}
        color="#3f9ec4"
        rough={0.3}
        round={0.007}
      />
      {/* Used by somebody with feelings. */}
      <Block
        at={[0.105, 0.02, 0]}
        size={[0.05, 0.03, 0.03]}
        color="#f4f6f4"
        rough={0.9}
        round={0.008}
      />
    </group>
  ),
  newspaper: () => (
    <>
      <Block
        at={[0, 0.02, 0]}
        size={[0.3, 0.04, 0.21]}
        color="#dcd8cc"
        rough={0.95}
        round={0.012}
      />
      <Print
        at={[0, 0.0415, -0.065]}
        size={[0.24, 0.06]}
        text="Heidebote"
        ink="#222222"
        paper="#dcd8cc"
        flat
      />
      {[-0.015, 0.01, 0.035, 0.06].map((z) => (
        <Block
          key={z}
          at={[-0.055, 0.041, z]}
          size={[0.12, 0.002, 0.008]}
          color="#8d8b84"
          round={0.001}
        />
      ))}
      <Block
        at={[0.075, 0.041, 0.022]}
        size={[0.1, 0.002, 0.085]}
        color="#6f7376"
        round={0.001}
      />
    </>
  ),
  eggbox: () => (
    <>
      <Block
        at={[0, 0.03, 0]}
        size={[0.27, 0.05, 0.18]}
        color="#a9a69b"
        rough={0.98}
        round={0.018}
      />
      {[-0.085, 0, 0.085].flatMap((x) =>
        [-0.042, 0.042].map((z) => (
          <Ball
            key={`${x}${z}`}
            at={[x, 0.052, z]}
            size={[0.04, 0.035, 0.038]}
            color="#b3b0a5"
            rough={0.98}
          />
        )),
      )}
    </>
  ),
  cardboard: () => (
    <group rotation={[0.04, 0, 0]}>
      <Block
        at={[0, 0.008, 0]}
        size={[0.4, 0.012, 0.3]}
        color="#b98d62"
        rough={0.95}
        round={0.002}
      />
      <Block
        at={[0.02, 0.022, 0.01]}
        size={[0.36, 0.012, 0.27]}
        color="#c49a70"
        rough={0.95}
        round={0.002}
        turn={0.05}
      />
      <Block
        at={[0.02, 0.029, 0.01]}
        size={[0.36, 0.002, 0.04]}
        color="#d8c08a"
        rough={0.3}
        round={0.001}
        turn={0.05}
      />
    </group>
  ),
  yoghurt: () => (
    <>
      <Turned outline={POT} color="#f3f3ee" rough={0.35} />
      <Rod
        at={[0, 0.06, 0]}
        radius={0.0475}
        top={0.0545}
        height={0.05}
        color="#d4577a"
        rough={0.35}
      />
      {/* The lid, still holding on. */}
      <group position={[0.06, 0.12, 0]} rotation={[0, 0, -1]}>
        <Rod
          at={[0.055, 0, 0]}
          radius={0.06}
          height={0.002}
          color="#d9dcde"
          metal={0.8}
          rough={0.3}
        />
      </group>
    </>
  ),
  milk: () => (
    <>
      <Block
        at={[0, 0.11, 0]}
        size={[0.11, 0.22, 0.11]}
        color="#f5f6f3"
        rough={0.45}
        round={0.006}
      />
      <Block
        at={[0, 0.045, 0]}
        size={[0.112, 0.09, 0.112]}
        color="#3f86c4"
        rough={0.45}
        round={0.006}
      />
      <Block
        at={[0, 0.235, 0]}
        size={[0.11, 0.05, 0.05]}
        color="#f5f6f3"
        rough={0.45}
        round={0.004}
      />
      <Print
        at={[0, 0.15, 0.0565]}
        size={[0.1, 0.025]}
        text="MILCH"
        ink="#2a5f94"
        paper="#f5f6f3"
      />
      <Rod
        at={[0.02, 0.245, 0.03]}
        radius={0.018}
        height={0.016}
        rotation={[1.2, 0, 0]}
        color="#d23f34"
        rough={0.4}
      />
    </>
  ),
  foil: () => (
    <group rotation={[0, 0.5, 0]}>
      {/* Crumpled, with a bit of everything still on it. */}
      {[
        [0, 0.045, 0, 0.075],
        [0.05, 0.035, 0.03, 0.05],
        [-0.05, 0.03, 0.025, 0.045],
        [0.01, 0.03, -0.055, 0.05],
      ].map(([x, y, z, size]) => (
        <mesh
          key={x}
          position={[x, y, z]}
          rotation={[x * 9, z * 9, 1]}
          castShadow
        >
          <icosahedronGeometry args={[size, 0]} />
          <meshStandardMaterial
            color="#d3d7da"
            metalness={0.85}
            roughness={0.35}
            flatShading
          />
        </mesh>
      ))}
      <Ball
        at={[0.02, 0.1, 0.03]}
        size={[0.018, 0.008, 0.014]}
        color="#7aa63f"
      />
    </group>
  ),
  tin: () => (
    <>
      <Rod
        at={[0, 0.045, 0]}
        radius={0.075}
        height={0.09}
        color="#c9ced0"
        metal={0.9}
        rough={0.3}
      />
      <Rod
        at={[0, 0.045, 0]}
        radius={0.0757}
        height={0.07}
        color="#c4663f"
        rough={0.5}
      />
      <Rod
        at={[0, 0.0905, 0]}
        radius={0.067}
        height={0.002}
        color="#54585a"
        metal={0.8}
        rough={0.4}
      />
      <group position={[-0.07, 0.09, 0]} rotation={[0, 0, 1.1]}>
        <Rod
          at={[0.07, 0, 0]}
          radius={0.07}
          height={0.003}
          color="#d5dadc"
          metal={0.9}
          rough={0.25}
        />
      </group>
    </>
  ),
  filter: () => (
    <>
      <Turned outline={FILTER} color="#c9a87c" rough={0.95} />
      <Rod
        at={[0, 0.06, 0]}
        radius={0.03}
        top={0.068}
        height={0.075}
        color="#2d1b10"
        rough={1}
      />
    </>
  ),
  banana: () => (
    <>
      {/* Lies there the way it does in every film. */}
      {[0, 1, 2, 3].map((side) => (
        <group key={side} rotation={[0, side * 1.57 + 0.3, 0]}>
          <group position={[0.035, 0.055, 0]} rotation={[0, 0, -0.75]}>
            <Ball
              at={[0.04, 0, 0]}
              size={[0.06, 0.007, 0.024]}
              color="#e8c232"
              rough={0.5}
            />
          </group>
          <Ball
            at={[0.125, 0.009, 0]}
            size={[0.05, 0.007, 0.02]}
            color="#dfb52c"
            rough={0.5}
          />
        </group>
      ))}
      <Rod
        at={[0, 0.085, 0]}
        radius={0.018}
        top={0.008}
        height={0.06}
        color="#8a7326"
      />
    </>
  ),
  eggshells: () => (
    <>
      {(
        [
          [-0.05, 0.3, 0.2],
          [0.045, -0.5, 1.4],
          [0.01, 0.9, 2.6],
        ] as const
      ).map(([x, tilt, turn], index) => (
        <group
          key={x}
          position={[x, 0.006, index === 2 ? 0.07 : 0]}
          rotation={[tilt, turn, 0]}
          scale={1.2}
        >
          <Turned outline={SHELL} color="#e6c3a0" rough={0.7} />
        </group>
      ))}
    </>
  ),
  jar: () => (
    <>
      <Turned outline={JAR} color="#dbe9e6" opacity={0.55} />
      <Rod
        at={[0, 0.03, 0]}
        radius={0.052}
        height={0.03}
        color="#8f1f3a"
        rough={0.3}
      />
      <Rod
        at={[0, 0.075, 0]}
        radius={0.0608}
        height={0.045}
        color="#f5efdf"
        rough={0.8}
      />
    </>
  ),
  bottle: () => (
    <>
      <Turned outline={WINE} color="#2450a6" />
      <Rod
        at={[0, 0.11, 0]}
        radius={0.0508}
        height={0.08}
        color="#efe7d2"
        rough={0.8}
      />
    </>
  ),
}
const MUG = [
  [0, 0],
  [0.045, 0],
  [0.05, 0.008],
  [0.05, 0.12],
  [0.044, 0.12],
  [0.044, 0.012],
] as const

/** One thing to throw away, standing on the floor. */
export const PieceBody = ({ id }: { id: PieceId }) => (
  <Baked key={id}>{SHAPES[id]()}</Baked>
)
