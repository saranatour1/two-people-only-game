import type { ReactNode } from 'react'
import { CatmullRomCurve3, DoubleSide, TubeGeometry, Vector3 } from 'three'
import type { FindKind } from '../../../../convex/lib/sleep'
import { Ball, Block, Rod, Sheet } from '../../world/parts'
import { sign } from '../../world/textures'

type FarKind = Exclude<
  FindKind,
  'rolls' | 'coffee' | 'flower' | 'coins' | 'box' | 'gnome'
>

/** One long roll of dough, lying flat: two loops and a twist. */
const DOUGH = new TubeGeometry(
  new CatmullRomCurve3(
    [
      [-0.09, 0.055, 0.1],
      [-0.03, 0.05, 0.03],
      [0.02, 0.035, -0.01],
      [0.09, 0.03, -0.08],
      [0.17, 0.03, -0.05],
      [0.17, 0.03, 0.05],
      [0.09, 0.03, 0.12],
      [0, 0.03, 0.14],
      [-0.09, 0.03, 0.12],
      [-0.17, 0.03, 0.05],
      [-0.17, 0.03, -0.05],
      [-0.09, 0.03, -0.08],
      [-0.02, 0.05, -0.01],
      [0.03, 0.065, 0.03],
      [0.09, 0.055, 0.1],
    ].map(([x, y, z]) => new Vector3(x, y, z)),
  ),
  90,
  0.028,
  10,
)
const SALT = [
  [0.17, 0.02],
  [0.13, 0.09],
  [0.04, 0.135],
  [-0.05, 0.137],
  [-0.14, 0.085],
  [-0.175, 0],
  [-0.13, -0.075],
  [0.12, -0.078],
] as const

/** Counted against the clock from the tip, and `size` times as large. */
const heart = (size: number) =>
  Array.from({ length: 40 }, (_, step) => {
    const angle = Math.PI + (step / 40) * Math.PI * 2
    return [
      Math.sin(-angle) ** 3 * 0.16 * size,
      (13 * Math.cos(angle) -
        5 * Math.cos(2 * angle) -
        2 * Math.cos(3 * angle) -
        Math.cos(4 * angle)) *
        0.01 *
        size,
    ] as const
  })
const HEART = heart(1)
const ICING = heart(0.86)
const INSIDE = heart(0.78)

const FUR = '#b98350'
const WOOL = '#a8402f'
const CANOPY = '#2f6fa3'

/** What turns up all over town. Each stands on its own origin. */
const GIFTS: Record<FarKind, ReactNode> = {
  pretzel: (
    <>
      <mesh geometry={DOUGH} castShadow receiveShadow>
        <meshStandardMaterial color="#8f4a1c" roughness={0.45} />
      </mesh>
      {[-0.09, 0.09].map((x) => (
        <Ball key={x} at={[x, 0.055, 0.1]} size={0.028} color="#8f4a1c" />
      ))}
      {SALT.map(([x, z]) => (
        <Block
          key={x}
          at={[x, 0.058, z]}
          size={[0.011, 0.009, 0.011]}
          turn={x * 20}
          color="#fbf8ef"
          round={0.002}
        />
      ))}
    </>
  ),
  heart: (
    <group position={[0, 0.17, 0]} rotation={[-0.2, 0, 0]}>
      <Sheet
        at={[0, 0, -0.012]}
        outline={HEART}
        thick={0.024}
        color="#7a4420"
        rough={0.9}
      />
      <Sheet
        at={[0, 0, 0.012]}
        outline={ICING}
        hole={INSIDE}
        thick={0.006}
        color="#f7f1ea"
      />
      <mesh position={[0, 0, 0.014]}>
        <planeGeometry args={[0.16, 0.04]} />
        <meshStandardMaterial
          map={sign('Für dich', '#fff6f0', '#c8324a')}
          roughness={0.6}
        />
      </mesh>
    </group>
  ),
  honey: (
    <>
      <Rod
        at={[0, 0.075, 0]}
        radius={0.062}
        height={0.15}
        color="#d9870f"
        rough={0.15}
        glow={0.15}
      />
      <Rod
        at={[0, 0.165, 0]}
        radius={0.066}
        height={0.035}
        color="#e8d9a8"
        rough={0.4}
      />
      <Block
        at={[0, 0.075, 0.061]}
        size={[0.08, 0.07, 0.006]}
        color="#f6efdc"
        round={0.002}
      />
      {/* The bee on the label. */}
      <Ball
        at={[0, 0.075, 0.066]}
        size={[0.02, 0.013, 0.004]}
        color="#e0a21b"
      />
      {[-0.007, 0.006].map((x) => (
        <Block
          key={x}
          at={[x, 0.075, 0.069]}
          size={[0.005, 0.024, 0.004]}
          color="#2a2018"
          round={0.001}
        />
      ))}
    </>
  ),
  cake: (
    <>
      <Rod at={[0, 0.006, 0]} radius={0.17} height={0.012} color="#f1ede4" />
      {(
        [
          [0.045, 0.06, '#6b3a1e'],
          [0.083, 0.016, '#f6e9d8'],
          [0.121, 0.06, '#6b3a1e'],
          [0.16, 0.018, '#f3a9b8'],
        ] as const
      ).map(([y, height, color]) => (
        <mesh key={y} position={[0, y, -0.05]} castShadow receiveShadow>
          {/* The half that is left, with its cut to the front. */}
          <cylinderGeometry
            args={[0.14, 0.14, height, 32, 1, false, Math.PI / 2, Math.PI]}
          />
          <meshStandardMaterial color={color} roughness={0.8} />
        </mesh>
      ))}
      {(
        [
          [0.045, 0.06, '#7d4826'],
          [0.083, 0.016, '#fbf1e3'],
          [0.121, 0.06, '#7d4826'],
          [0.16, 0.018, '#f3a9b8'],
        ] as const
      ).map(([y, height, color]) => (
        <mesh key={y} position={[0, y, -0.0495]}>
          <planeGeometry args={[0.28, height]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
      ))}
      {[-0.08, 0, 0.08].map((x) => (
        <Ball
          key={x}
          at={[x, 0.182, x ? -0.08 : -0.14]}
          size={0.018}
          color="#b3202f"
          rough={0.25}
        />
      ))}
    </>
  ),
  cocoa: (
    <>
      <Rod
        at={[0, 0.065, 0]}
        radius={0.055}
        top={0.062}
        height={0.13}
        color="#b8433a"
        rough={0.35}
      />
      <Rod at={[0, 0.128, 0]} radius={0.055} height={0.008} color="#5b3018" />
      <mesh position={[0.07, 0.068, 0]} castShadow>
        <torusGeometry args={[0.033, 0.009, 10, 24]} />
        <meshStandardMaterial color="#b8433a" roughness={0.35} />
      </mesh>
      {(
        [
          [-0.02, 0.015],
          [0.022, 0.02],
          [0.002, -0.022],
        ] as const
      ).map(([x, z]) => (
        <Block
          key={x}
          at={[x, 0.137, z]}
          size={[0.026, 0.022, 0.026]}
          turn={x * 30}
          color="#fbf6ee"
          round={0.007}
        />
      ))}
    </>
  ),
  teddy: (
    <>
      <Ball
        at={[0, 0.1, 0]}
        size={[0.085, 0.095, 0.07]}
        color={FUR}
        rough={1}
      />
      <Ball
        at={[0, 0.095, 0.03]}
        size={[0.055, 0.065, 0.048]}
        color="#dcb585"
        rough={1}
      />
      <Ball at={[0, 0.235, 0]} size={0.07} color={FUR} rough={1} />
      <Ball
        at={[0, 0.215, 0.055]}
        size={[0.032, 0.026, 0.026]}
        color="#dcb585"
        rough={1}
      />
      <Ball
        at={[0, 0.226, 0.08]}
        size={[0.011, 0.008, 0.007]}
        color="#2a1d15"
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball
            at={[side * 0.055, 0.29, 0]}
            size={[0.028, 0.028, 0.016]}
            color={FUR}
            rough={1}
          />
          <Ball
            at={[side * 0.09, 0.13, 0.025]}
            size={[0.028, 0.055, 0.03]}
            color={FUR}
            rough={1}
          />
          <Ball
            at={[side * 0.055, 0.032, 0.075]}
            size={[0.034, 0.032, 0.06]}
            color={FUR}
            rough={1}
          />
        </group>
      ))}
      <Ball
        at={[-0.025, 0.25, 0.062]}
        size={0.009}
        color="#17110d"
        rough={0.2}
      />
      {/* Where the other eye was, there are two stitches now. */}
      {[-0.8, 0.8].map((turn) => (
        <group
          key={turn}
          position={[0.025, 0.25, 0.066]}
          rotation={[0, 0, turn]}
        >
          <Block
            at={[0, 0, 0]}
            size={[0.024, 0.005, 0.004]}
            color="#17110d"
            round={0.001}
          />
        </group>
      ))}
    </>
  ),
  socks: (
    <>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.06, 0, side * 0.012]}
          rotation={[0, side * 0.15, 0]}
        >
          <Rod
            at={[0, 0.12, -0.03]}
            radius={0.036}
            top={0.04}
            height={0.16}
            color={WOOL}
            rough={1}
          />
          <Rod
            at={[0, 0.205, -0.03]}
            radius={0.044}
            height={0.04}
            color="#efe6d6"
            rough={1}
          />
          <Rod
            at={[0, 0.15, -0.03]}
            radius={0.0405}
            height={0.018}
            color="#efe6d6"
            rough={1}
          />
          <Ball
            at={[0, 0.038, 0.015]}
            size={[0.038, 0.038, 0.085]}
            color={WOOL}
            rough={1}
          />
          <Ball
            at={[0, 0.036, 0.068]}
            size={[0.034, 0.033, 0.036]}
            color="#efe6d6"
            rough={1}
          />
        </group>
      ))}
    </>
  ),
  balloon: (
    <>
      {/* A stone holds it down, or it would be gone. */}
      <Ball at={[0, 0.025, 0]} size={[0.05, 0.03, 0.04]} color="#8b8d88" />
      <Rod
        at={[0, 0.2, 0]}
        radius={0.0025}
        height={0.34}
        sides={6}
        color="#f2ede2"
      />
      <Rod
        at={[0, 0.375, 0]}
        radius={0.014}
        top={0.004}
        height={0.02}
        color="#d63a4e"
      />
      <Ball
        at={[0, 0.49, 0]}
        size={[0.095, 0.115, 0.095]}
        color="#d63a4e"
        rough={0.18}
      />
    </>
  ),
  umbrella: (
    // Open, and lying on its side where the wind left it.
    <group position={[0, 0.115, 0]} rotation={[0.95, 0, 0.25]}>
      <mesh castShadow>
        <sphereGeometry args={[0.17, 8, 8, 0, Math.PI * 2, 0, Math.PI / 2.4]} />
        <meshStandardMaterial
          color={CANOPY}
          roughness={0.6}
          side={DoubleSide}
          flatShading
        />
      </mesh>
      <Rod at={[0, 0.18, 0]} radius={0.004} height={0.03} color="#33302c" />
      <Rod at={[0, 0.03, 0]} radius={0.004} height={0.28} color="#33302c" />
      <mesh position={[0.018, -0.11, 0]} rotation={[0, 0, Math.PI]} castShadow>
        <torusGeometry args={[0.018, 0.006, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#7a4a26" roughness={0.5} />
      </mesh>
    </group>
  ),
  ticket: (
    <group position={[0, 0.075, 0]} rotation={[-0.35, 0, 0]}>
      <Block
        at={[0, 0, 0]}
        size={[0.22, 0.14, 0.005]}
        color="#e9b52c"
        round={0.002}
      />
      <mesh position={[0, 0.042, 0.004]}>
        <planeGeometry args={[0.19, 0.0475]} />
        <meshStandardMaterial map={sign('GLÜCK', '#ffffff', '#c22f3b')} />
      </mesh>
      <mesh position={[0, -0.025, 0.004]}>
        <planeGeometry args={[0.19, 0.0475]} />
        <meshStandardMaterial map={sign('€5  €5  €5', '#22303a', '#cfd4d6')} />
      </mesh>
    </group>
  ),
}

export const Gift = ({ kind }: { kind: FarKind }) => (
  <group>{GIFTS[kind]}</group>
)
