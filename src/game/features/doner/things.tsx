import { useMemo } from 'react'
import { CylinderGeometry } from 'three'
import type { BreadId } from '../../../../convex/lib/doner'
import { Ball, Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import type { Bites } from './items'

const CRUST = '#c98d49'
const CRUMB = '#efd9ac'
const FOIL = '#d3d7da'
const MEAT = ['#8a4f2c', '#a5652f', '#6f3a1c']

/** A döner in your hands, from whole to nearly gone. */
export function DonerBody({ bread, bites }: { bread: BreadId; bites: Bites }) {
  const Bread = BODIES[bread]
  return (
    // Close to the chest, where both hands reach it.
    <group position={[0, 0, -0.08]}>
      <Bread bites={bites} />
    </group>
  )
}

const GREENS = [
  ['#7fae45', -0.92, 0.5],
  ['#94bd55', -0.45, -0.75],
  ['#c23a2b', -0.6, 0.35],
  ['#f4efe2', -0.12, 0.7],
  ['#7a2f5c', 0.18, -0.6],
  ['#7fae45', 0.42, 0.65],
  ['#c23a2b', 0.62, -0.35],
  ['#94bd55', 0.94, 0.3],
] as const
const STRIPS = [-0.75, -0.42, -0.1, 0.24, 0.55, 0.85]

/**
 * What looks out at the top: strips of meat between salad, spread over an area
 * of `wide` by `deep` metres. Less of it after every bite.
 */
function Toppings({
  y,
  wide,
  deep,
  bites,
}: {
  y: number
  wide: number
  deep: number
  bites: Bites
}) {
  const left = 1 - bites * 0.34
  return (
    <group position={[0, y, 0]}>
      {GREENS.slice(0, Math.ceil(GREENS.length * left)).map(
        ([color, x, z], index) => (
          <Ball
            key={index}
            at={[(x * wide) / 2, (index % 3) * 0.004, (z * deep) / 2]}
            size={[0.021, 0.013, 0.017]}
            color={color}
            rough={0.55}
          />
        ),
      )}
      {STRIPS.slice(0, Math.ceil(STRIPS.length * left)).map((x, index) => (
        <Block
          key={x}
          at={[(x * wide) / 2, 0.011, ((index % 2 ? 0.3 : -0.3) * deep) / 2]}
          size={[0.046, 0.011, 0.024]}
          turn={index * 1.3}
          tilt={index % 2 ? 0.5 : -0.35}
          color={MEAT[index % MEAT.length]}
          rough={0.5}
          round={0.005}
        />
      ))}
    </group>
  )
}

/** A quarter of a flatbread, cut open and full. */
function Pocket({ bites }: { bites: Bites }) {
  const half = useMemo(
    () => new CylinderGeometry(0.125, 0.125, 0.026, 36, 1, false, 0, Math.PI),
    [],
  )
  const inside = useMemo(
    () => new CylinderGeometry(0.118, 0.118, 0.012, 36, 1, false, 0, Math.PI),
    [],
  )
  return (
    <group
      position={[0, 0.155, 0]}
      rotation={[-0.3, 0, 0]}
      scale={[1 - bites * 0.26, 1 - bites * 0.1, 1]}
    >
      {[-1, 1].map((side) => (
        // Both halves lean outwards, so that everything fits in between.
        <group key={side} rotation={[side * 0.17, 0, 0]}>
          <mesh
            geometry={half}
            position={[0, 0, side * 0.038]}
            rotation={[Math.PI / 2, -Math.PI / 2, 0]}
            castShadow
          >
            <meshStandardMaterial color={CRUST} roughness={0.8} />
          </mesh>
          <mesh
            geometry={inside}
            position={[0, 0.001, side * 0.02]}
            rotation={[Math.PI / 2, -Math.PI / 2, 0]}
          >
            <meshStandardMaterial color={CRUMB} roughness={0.95} />
          </mesh>
          {/* Sesame. */}
          {[-0.07, -0.025, 0.03, 0.075].map((x, index) => (
            <Ball
              key={x}
              at={[x, -0.022 - (index % 2) * 0.022, side * 0.0515]}
              size={[0.005, 0.0028, 0.002]}
              color="#f6e6c0"
            />
          ))}
        </group>
      ))}
      <Toppings y={0.004} wide={0.2} deep={0.062} bites={0} />
      <Block
        at={[0, -0.095, 0]}
        size={[0.19, 0.075, 0.1]}
        color={FOIL}
        metal={0.8}
        rough={0.4}
        round={0.03}
      />
    </group>
  )
}

function Wrap({ bites }: { bites: Bites }) {
  const tall = 0.27 - bites * 0.07
  return (
    <group rotation={[-0.3, 0, 0.12]}>
      <Rod
        at={[0, tall / 2, 0]}
        radius={0.044}
        top={0.05}
        height={tall}
        color="#e6cb98"
        rough={0.9}
      />
      {/* Where it touched the grill. */}
      {[0.15, 0.185, 0.225]
        .filter((y) => y < tall - 0.02)
        .map((y, index) => (
          <Ball
            key={y}
            at={[(index - 1) * 0.02, y, 0.043]}
            size={[0.012, 0.007, 0.004]}
            color="#b98645"
          />
        ))}
      {/* The end of the flatbread, rolled around. */}
      <Block
        at={[0.03, tall / 2 + 0.03, 0.037]}
        size={[0.01, tall - 0.08, 0.008]}
        turn={0.6}
        color="#d5b67d"
        rough={0.9}
        round={0.003}
      />
      <Rod
        at={[0, 0.055, 0]}
        radius={0.047}
        top={0.055}
        height={0.115}
        color={FOIL}
        metal={0.8}
        rough={0.4}
        sides={11}
      />
      <Toppings y={tall} wide={0.07} deep={0.07} bites={bites} />
    </group>
  )
}

function Carton({ bites }: { bites: Bites }) {
  return (
    <group>
      <Rod
        at={[0, 0.07, 0]}
        radius={0.076}
        top={0.102}
        height={0.14}
        color="#f3efe4"
        rough={0.8}
        sides={4}
        rotation={[0, Math.PI / 4, 0]}
      />
      <mesh position={[0, 0.075, 0.0665]} rotation={[-0.13, 0, 0]}>
        <planeGeometry args={[0.108, 0.034]} />
        <meshStandardMaterial map={sign('DÖNER', '#fff6e2', '#b3261e')} />
      </mesh>
      <Block
        at={[0, 0.139, 0]}
        size={[0.128, 0.006, 0.128]}
        color="#c79a58"
        rough={0.9}
        round={0.002}
      />
      <Toppings y={0.146} wide={0.11} deep={0.1} bites={bites} />
      <Block
        at={[0.03, 0.18, -0.025]}
        size={[0.013, 0.12, 0.005]}
        color="#c9a36a"
        tilt={-0.35}
        round={0.002}
      />
    </group>
  )
}

const BODIES = { bread: Pocket, wrap: Wrap, box: Carton }
