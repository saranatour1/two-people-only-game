import type { ReactNode } from 'react'
import { DoubleSide } from 'three'
import type { PieceId } from '../../../../convex/lib/trash'
import { Ball, Block, Rod } from '../../world/parts'
import { Print, Turned } from './made-of'

/** Bags, wrappers and scraps: what is left of things after you used them. */

/** An empty bag, lying flat, with the end torn off. */
function Packet({
  size: [width, length],
  color,
  text,
  ink,
  label = color,
  rough = 0.35,
}: {
  size: [number, number]
  color: string
  text: string
  ink: string
  label?: string
  rough?: number
}) {
  return (
    <>
      <Block
        at={[0, 0.014, 0]}
        size={[width, 0.022, length]}
        color={color}
        rough={rough}
        round={0.01}
      />
      {/* Still a little air in it. */}
      <Ball
        at={[0, 0.016, length * 0.17]}
        size={[width * 0.46, 0.014, length * 0.3]}
        color={color}
        rough={rough}
      />
      <Print
        at={[0, 0.0265, -length * 0.22]}
        size={[width * 0.86, width * 0.215]}
        text={text}
        ink={ink}
        paper={label}
        flat
      />
      {[-0.33, 0, 0.33].map((x, index) => (
        <Block
          key={x}
          at={[x * width, 0.02, -length * 0.5]}
          size={[width * 0.34, 0.004, 0.04]}
          color={color}
          rough={rough}
          round={0.001}
          tilt={index % 2 ? 0.5 : -0.25}
          turn={(index - 1) * 0.2}
        />
      ))}
    </>
  )
}

/** A plastic tray with a rim, and the film peeled off it to one side. */
function Tray({
  size: [width, depth],
  color,
  children,
}: {
  size: [number, number]
  color: string
  children?: ReactNode
}) {
  return (
    <>
      <Block
        at={[0, 0.006, 0]}
        size={[width, 0.012, depth]}
        color={color}
        rough={0.3}
        round={0.004}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            at={[(side * width) / 2, 0.022, 0]}
            size={[0.012, 0.044, depth]}
            color={color}
            rough={0.3}
            round={0.004}
          />
          <Block
            at={[0, 0.022, (side * depth) / 2]}
            size={[width, 0.044, 0.012]}
            color={color}
            rough={0.3}
            round={0.004}
          />
        </group>
      ))}
      <group position={[-width / 2, 0.045, 0]} rotation={[0, 0, 0.7]}>
        <mesh position={[width * 0.36, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[width * 0.72, depth]} />
          <meshStandardMaterial
            color="#e6eef0"
            roughness={0.1}
            transparent
            opacity={0.45}
            side={DoubleSide}
          />
        </mesh>
      </group>
      {children}
    </>
  )
}

/** A small cardboard box, open at the top, that somebody has stepped on a bit. */
const Carton = ({
  color,
  label,
  text,
  ink,
}: {
  color: string
  label: string
  text: string
  ink: string
}) => (
  <group rotation={[0, 0.2, 0]}>
    <Block
      at={[0, 0.085, 0]}
      size={[0.13, 0.17, 0.055]}
      color={color}
      rough={0.8}
      round={0.003}
    />
    <Block
      at={[0, 0.1705, 0]}
      size={[0.118, 0.002, 0.043]}
      color="#4a3a2a"
      rough={1}
      round={0.001}
    />
    {[-1, 1].map((side) => (
      <Block
        key={side}
        at={[0, 0.183, side * 0.038]}
        size={[0.128, 0.003, 0.04]}
        color="#cdb48e"
        rough={0.95}
        round={0.001}
        tilt={side * -0.85}
      />
    ))}
    <Print
      at={[0, 0.125, 0.0285]}
      size={[0.115, 0.029]}
      text={text}
      ink={ink}
      paper={label}
    />
    {/* The window, with nothing behind it any more. */}
    <Block
      at={[0, 0.06, 0.028]}
      size={[0.07, 0.055, 0.002]}
      color="#6d5a45"
      rough={0.1}
      round={0.001}
    />
  </group>
)

/** A few thin things on a heap, each lying its own way. */
const Heap = ({
  color,
  back = color,
  size,
}: {
  color: string
  /** The side that was not outside. */
  back?: string
  size: [number, number, number]
}) => (
  <>
    {[0, 1, 2, 3, 4, 5, 6].map((index) => {
      const around = index * 2.4
      const out = index === 0 ? 0 : 0.03 + (index % 3) * 0.018
      return (
        <group
          key={index}
          position={[
            Math.cos(around) * out,
            0.012 + (6 - index) * 0.006,
            Math.sin(around) * out,
          ]}
          rotation={[(index % 3) * 0.3 - 0.3, around, (index % 2) * 0.5 - 0.2]}
        >
          <Ball
            at={[0, 0, 0]}
            size={size}
            color={index % 3 === 1 ? back : color}
            rough={0.75}
          />
        </group>
      )
    })}
  </>
)

const SHAMPOO = [
  [0, 0],
  [0.045, 0],
  [0.05, 0.01],
  [0.05, 0.16],
  [0.035, 0.19],
  [0.018, 0.195],
  [0, 0.195],
] as const
const TUB = [
  [0, 0],
  [0.05, 0],
  [0.062, 0.075],
  [0.068, 0.077],
  [0.068, 0.083],
  [0.058, 0.081],
  [0.047, 0.012],
] as const
const KRAUT_JAR = [
  [0, 0],
  [0.062, 0],
  [0.068, 0.012],
  [0.068, 0.13],
  [0.055, 0.15],
  [0.055, 0.168],
] as const
const CAVIAR_JAR = [
  [0, 0],
  [0.046, 0],
  [0.05, 0.006],
  [0.05, 0.042],
  [0.044, 0.05],
] as const
const CUP = [
  [0, 0],
  [0.036, 0],
  [0.05, 0.14],
  [0.053, 0.143],
] as const

export const USED = {
  peelings: () => (
    <Heap color="#a9804c" back="#ead9a4" size={[0.055, 0.005, 0.016]} />
  ),
  onionskins: () => (
    <Heap color="#bf7a35" back="#e0b070" size={[0.036, 0.007, 0.028]} />
  ),
  stalks: () => (
    <>
      {[
        [-0.045, 0.01, 0.3],
        [0.04, 0.035, 1.2],
        [0.01, -0.05, 2.2],
      ].map(([x, z, turn]) => (
        <group key={x} position={[x, 0, z]} rotation={[0, turn, 0]}>
          <Ball
            at={[0, 0.01, 0]}
            size={[0.03, 0.011, 0.03]}
            color="#c93a2b"
            rough={0.35}
          />
          {[0, 1, 2, 3, 4].map((leaf) => (
            <group key={leaf} rotation={[0, leaf * 1.257, 0]}>
              <Ball
                at={[0.02, 0.022, 0]}
                size={[0.02, 0.003, 0.006]}
                color="#4f8a3a"
              />
            </group>
          ))}
          <Rod
            at={[0, 0.035, 0]}
            radius={0.004}
            height={0.03}
            rotation={[0.3, 0, 0.2]}
            color="#5d8f3f"
          />
        </group>
      ))}
    </>
  ),
  carrottops: () => (
    <>
      {[
        [-0.04, 0, 0.2],
        [0.035, 0.03, 1.9],
        [0.015, -0.05, 3.6],
      ].map(([x, z, turn]) => (
        <group key={x} position={[x, 0, z]} rotation={[0, turn, 0]}>
          <Rod
            at={[0, 0.013, 0]}
            radius={0.018}
            top={0.015}
            height={0.02}
            rotation={[0, 0, Math.PI / 2]}
            color="#e67a2c"
            rough={0.7}
          />
          {[-0.45, -0.15, 0.15, 0.45].map((leaf) => (
            <group key={leaf} rotation={[0, leaf, 0.12]}>
              <Ball
                at={[0.065, 0.013, 0]}
                size={[0.055, 0.004, 0.009]}
                color={leaf > 0 ? '#5f9440' : '#4a7d35'}
              />
            </group>
          ))}
        </group>
      ))}
    </>
  ),
  stems: () => (
    <>
      {[
        [-0.045, 0.01, 0.3],
        [0.03, 0.04, 1.4],
        [0.02, -0.045, 2.5],
        [0.075, -0.005, 0.9],
      ].map(([x, z, turn]) => (
        <group key={x} position={[x, 0.014, z]} rotation={[0, turn, 0]}>
          <Rod
            at={[0, 0, 0]}
            radius={0.016}
            top={0.012}
            height={0.05}
            rotation={[0, 0, Math.PI / 2]}
            color="#eee3cd"
            rough={0.85}
          />
          <Ball
            at={[0.026, 0, 0]}
            size={[0.006, 0.016, 0.016]}
            color="#8a6a4c"
            rough={1}
          />
        </group>
      ))}
    </>
  ),
  core: () => (
    <group position={[0, 0.035, 0]} rotation={[0, 0.5, 1.35]}>
      <Rod
        at={[0, 0, 0]}
        radius={0.013}
        height={0.08}
        color="#f0e3b4"
        rough={0.7}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball
            at={[0, side * 0.045, 0]}
            size={[0.035, 0.016, 0.035]}
            color="#c23b2e"
            rough={0.3}
          />
          <Rod
            at={[0, side * 0.027, 0]}
            radius={side > 0 ? 0.013 : 0.03}
            top={side > 0 ? 0.03 : 0.013}
            height={0.024}
            color="#f0e3b4"
            rough={0.7}
          />
        </group>
      ))}
      <Rod
        at={[0, 0.07, 0]}
        radius={0.003}
        height={0.03}
        rotation={[0, 0, 0.3]}
        color="#5a3d22"
      />
      <Ball
        at={[0.012, 0, 0.004]}
        size={[0.004, 0.007, 0.004]}
        color="#3b2314"
      />
    </group>
  ),
  leftovers: () => <Leftovers />,
  meat: () => (
    <>
      <Leftovers />
      {[
        [-0.03, 0.02, 0.4],
        [0.035, -0.015, 1.7],
        [0.005, 0.05, 2.6],
      ].map(([x, z, turn]) => (
        <Block
          key={x}
          at={[x, 0.066, z]}
          size={[0.05, 0.012, 0.035]}
          color="#d9828a"
          rough={0.4}
          round={0.005}
          turn={turn}
          tilt={0.2}
        />
      ))}
    </>
  ),
  bouquet: () => (
    <group rotation={[0, 0.4, 0]}>
      {[-2, -1, 0, 1, 2].map((stem) => (
        <group key={stem} rotation={[0, stem * 0.13, 0]}>
          <Rod
            at={[0, 0.012 + (stem % 2 ? 0.01 : 0), 0]}
            radius={0.005}
            height={0.26}
            rotation={[Math.PI / 2, 0, 0]}
            color="#7c8748"
          />
          <Ball
            at={[0, 0.026, -0.14]}
            size={[0.026, 0.02, 0.034]}
            color={stem % 2 ? '#a8587a' : '#b98a3e'}
            rough={0.9}
          />
          <Ball
            at={[0.015, 0.014, 0.03 * stem]}
            size={[0.012, 0.003, 0.04]}
            color="#8b8f4c"
            rough={0.9}
          />
        </group>
      ))}
    </group>
  ),
  teabag: () => (
    <group rotation={[0, 0.4, 0]}>
      <Block
        at={[0, 0.012, 0]}
        size={[0.08, 0.02, 0.09]}
        color="#8a5a33"
        rough={0.95}
        round={0.009}
      />
      {/* The string, and the label with the advice on it. */}
      <Rod
        at={[0.02, 0.012, 0.085]}
        radius={0.002}
        height={0.09}
        rotation={[Math.PI / 2, 0, 0.35]}
        color="#efe9da"
      />
      <Block
        at={[0.038, 0.006, 0.145]}
        size={[0.05, 0.004, 0.045]}
        color="#d8b23c"
        round={0.001}
        turn={0.3}
      />
    </group>
  ),
  fishbones: () => (
    <group rotation={[0, 0.35, 0]}>
      <Rod
        at={[0, 0.016, 0]}
        radius={0.005}
        height={0.24}
        rotation={[0, 0, Math.PI / 2]}
        color="#efe9d8"
      />
      {[-3, -2, -1, 0, 1, 2].map((rib) => (
        <Rod
          key={rib}
          at={[rib * 0.028, 0.016, 0]}
          radius={0.003}
          height={0.1 - Math.abs(rib + 0.5) * 0.014}
          rotation={[Math.PI / 2, 0, -0.25]}
          color="#efe9d8"
        />
      ))}
      <Ball
        at={[-0.135, 0.022, 0]}
        size={[0.04, 0.02, 0.032]}
        color="#aeb9b8"
        rough={0.35}
      />
      <Ball at={[-0.145, 0.037, 0.012]} size={0.007} color="#1d2122" />
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[0.115, 0.015, 0]}
          rotation={[0, side * 0.6, 0]}
        >
          <Ball
            at={[0.03, 0, 0]}
            size={[0.036, 0.004, 0.013]}
            color="#aeb9b8"
            rough={0.35}
          />
        </group>
      ))}
    </group>
  ),
  candle: () => (
    <>
      <Ball
        at={[0, 0.004, 0]}
        size={[0.065, 0.008, 0.055]}
        color="#c8463a"
        rough={0.4}
      />
      <Rod
        at={[0, 0.035, 0]}
        radius={0.026}
        top={0.024}
        height={0.065}
        color="#c8463a"
        rough={0.4}
      />
      <Ball
        at={[0.024, 0.045, 0.006]}
        size={[0.008, 0.022, 0.008]}
        color="#d2564a"
        rough={0.35}
      />
      <Rod
        at={[0.003, 0.075, 0]}
        radius={0.003}
        height={0.022}
        rotation={[0, 0, -0.4]}
        color="#1c1a19"
        rough={1}
      />
    </>
  ),
  plaster: () => (
    <group rotation={[0, 0.5, 0]}>
      <Block
        at={[0, 0.006, 0]}
        size={[0.18, 0.006, 0.055]}
        color="#dba982"
        rough={0.85}
        round={0.003}
      />
      <Block
        at={[0, 0.011, 0]}
        size={[0.06, 0.006, 0.048]}
        color="#f6f2ea"
        rough={0.95}
        round={0.002}
      />
      <Ball
        at={[0.004, 0.0135, 0.002]}
        size={[0.016, 0.002, 0.012]}
        color="#a3302a"
      />
    </group>
  ),
  breadbag: () => (
    <>
      <Packet
        size={[0.19, 0.3]}
        color="#d2ab74"
        text="BÄCKER"
        ink="#7a3f1c"
        rough={0.95}
      />
      {[
        [0.02, -0.19],
        [-0.05, -0.2],
        [0.07, -0.21],
      ].map(([x, z]) => (
        <Ball key={x} at={[x, 0.005, z]} size={0.006} color="#b77b3b" />
      ))}
    </>
  ),
  flourbag: () => (
    <>
      <Packet
        size={[0.17, 0.25]}
        color="#f4efe2"
        text="MEHL 405"
        ink="#2f5e9e"
        rough={0.95}
      />
      <Ball
        at={[0.02, 0.002, -0.17]}
        size={[0.06, 0.004, 0.035]}
        color="#fffdf6"
        rough={1}
      />
    </>
  ),
  ricebox: () => (
    <Carton color="#2f7d6a" label="#f4efe0" text="REIS" ink="#2f7d6a" />
  ),
  lentilbox: () => (
    <Carton color="#b5652b" label="#f4efe0" text="LINSEN" ink="#8a4518" />
  ),
  krautjar: () => (
    <>
      <Turned outline={KRAUT_JAR} color="#dbe9e6" opacity={0.55} />
      <Rod
        at={[0, 0.075, 0]}
        radius={0.0688}
        height={0.06}
        color="#dfe6b8"
        rough={0.8}
      />
      <Print
        at={[0, 0.075, 0.0695]}
        size={[0.09, 0.0225]}
        text="KRAUT"
        ink="#41682c"
        paper="#dfe6b8"
      />
      {/* What nobody could reach with a fork. */}
      <Ball
        at={[0.01, 0.01, 0.01]}
        size={[0.04, 0.007, 0.03]}
        color="#e6dda0"
      />
    </>
  ),
  caviarjar: () => (
    <>
      <Turned outline={CAVIAR_JAR} color="#dbe9e6" opacity={0.55} />
      <Rod
        at={[0, 0.022, 0]}
        radius={0.0508}
        height={0.024}
        color="#1d2a4d"
        rough={0.4}
      />
      <Ball
        at={[-0.01, 0.007, 0.01]}
        size={[0.028, 0.004, 0.022]}
        color="#17181c"
        rough={0.2}
      />
      <group position={[0.075, 0.03, 0.02]} rotation={[0, 0, 1.05]}>
        <Rod
          at={[0, 0, 0]}
          radius={0.05}
          height={0.012}
          color="#d2ae4c"
          metal={0.8}
          rough={0.3}
        />
      </group>
    </>
  ),
  envelope: () => (
    <group rotation={[0, 0.15, 0]}>
      <Block
        at={[0, 0.006, 0]}
        size={[0.24, 0.008, 0.13]}
        color="#f3f2ec"
        rough={0.85}
        round={0.001}
      />
      <Block
        at={[-0.05, 0.0105, 0.02]}
        size={[0.1, 0.002, 0.045]}
        color="#b9cdd6"
        rough={0.08}
        round={0.001}
      />
      <Print
        at={[0.055, 0.011, -0.045]}
        size={[0.1, 0.025]}
        text="Finanzamt"
        ink="#333333"
        paper="#f3f2ec"
        flat
      />
      {/* Opened with a thumb. */}
      {[-0.08, -0.03, 0.03, 0.08].map((x, index) => (
        <Block
          key={x}
          at={[x, 0.014, -0.066]}
          size={[0.05, 0.003, 0.02]}
          color="#e4e2d8"
          rough={0.9}
          round={0.001}
          tilt={index % 2 ? 0.7 : 0.35}
          turn={index % 2 ? 0.2 : -0.15}
        />
      ))}
    </group>
  ),
  chocolates: () => (
    <>
      <Block
        at={[0, 0.018, 0]}
        size={[0.26, 0.034, 0.17]}
        color="#7d1f35"
        rough={0.4}
        round={0.005}
      />
      <Block
        at={[0, 0.032, 0]}
        size={[0.235, 0.008, 0.145]}
        color="#3a1a14"
        rough={0.8}
        round={0.002}
      />
      {[-0.078, -0.026, 0.026, 0.078].flatMap((x) =>
        [-0.036, 0.036].map((z) => (
          <Rod
            key={`${x}${z}`}
            at={[x, 0.037, z]}
            radius={0.02}
            top={0.024}
            height={0.005}
            color="#d6b25a"
            metal={0.5}
            rough={0.4}
          />
        )),
      )}
      {/* The lid leans on it. */}
      <group position={[0.02, 0.04, 0.1]} rotation={[0.45, 0.12, 0]}>
        <Block
          at={[0, 0, 0]}
          size={[0.265, 0.012, 0.175]}
          color="#92273f"
          rough={0.4}
          round={0.004}
        />
        <Print
          at={[0, 0.0065, 0]}
          size={[0.2, 0.05]}
          text="Pralinen"
          ink="#ecd08a"
          paper="#92273f"
          flat
        />
      </group>
    </>
  ),
  net: () => (
    <group rotation={[0, 0.3, 0]}>
      {[0, 1, 2, 3, 4].map((index) => (
        <mesh
          key={index}
          position={[(index - 2) * 0.034, 0.022, index % 2 ? 0.012 : -0.01]}
          rotation={[Math.PI / 2 - 0.25, index * 0.35 - 0.6, 0]}
          castShadow
        >
          <torusGeometry args={[0.055, 0.0035, 6, 22]} />
          <meshStandardMaterial color="#e08a2a" roughness={0.5} />
        </mesh>
      ))}
      {[-0.045, -0.015, 0.015, 0.045].map((z) => (
        <Rod
          key={z}
          at={[0, 0.02 + (0.045 - Math.abs(z)) * 0.3, z]}
          radius={0.003}
          height={0.21}
          rotation={[0, z * 5, Math.PI / 2]}
          color="#e08a2a"
          sides={6}
        />
      ))}
      <Block
        at={[0.125, 0.014, 0]}
        size={[0.05, 0.005, 0.09]}
        color="#f4efe0"
        round={0.001}
        tilt={0.1}
      />
      <Rod
        at={[0.1, 0.016, 0]}
        radius={0.008}
        height={0.022}
        rotation={[Math.PI / 2, 0, 0]}
        color="#c9ced0"
        metal={0.8}
        rough={0.3}
      />
    </group>
  ),
  butter: () => (
    <>
      <Block
        at={[0, 0.005, 0]}
        size={[0.2, 0.005, 0.16]}
        color="#d9dbd8"
        metal={0.5}
        rough={0.35}
        round={0.002}
        turn={0.2}
      />
      {(
        [
          [0, -0.075, 0.6, 0.16],
          [0, 0.075, -0.6, 0.18],
        ] as const
      ).map(([x, z, tilt, width]) => (
        <Block
          key={z}
          at={[x, 0.022, z]}
          size={[width, 0.004, 0.06]}
          color="#e9c94c"
          metal={0.3}
          rough={0.4}
          round={0.001}
          tilt={tilt}
          turn={0.2}
        />
      ))}
      <Print
        at={[0.005, 0.009, 0]}
        size={[0.13, 0.0325]}
        text="BUTTER"
        ink="#2d5c9a"
        paper="#e9c94c"
        flat
      />
      <Ball
        at={[0.06, 0.01, 0.035]}
        size={[0.018, 0.006, 0.012]}
        color="#f3dd83"
        rough={0.3}
      />
    </>
  ),
  cheese: () => (
    <Tray size={[0.2, 0.15]} color="#e9b93a">
      <Print
        at={[0, 0.0135, 0]}
        size={[0.15, 0.0375]}
        text="KÄSE"
        ink="#7a4b10"
        paper="#e9b93a"
        flat
      />
    </Tray>
  ),
  ham: () => (
    <Tray size={[0.19, 0.16]} color="#26282a">
      <Print
        at={[0, 0.0135, 0]}
        size={[0.15, 0.0375]}
        text="SCHINKEN"
        ink="#f3d9d9"
        paper="#a63e48"
        flat
      />
    </Tray>
  ),
  sausage: () => (
    <Tray size={[0.24, 0.13]} color="#f1efe8">
      <Print
        at={[0, 0.0135, 0]}
        size={[0.18, 0.045]}
        text="BRATWURST"
        ink="#fff6e4"
        paper="#8c4a2b"
        flat
      />
    </Tray>
  ),
  quarktub: () => (
    <>
      <Turned outline={TUB} color="#f6f6f2" rough={0.35} />
      <Rod
        at={[0, 0.04, 0]}
        radius={0.0563}
        top={0.0608}
        height={0.04}
        color="#3a78b8"
        rough={0.35}
      />
      <Print
        at={[0, 0.041, 0.061]}
        size={[0.056, 0.014]}
        text="QUARK"
        ink="#ffffff"
        paper="#3a78b8"
      />
      <group position={[-0.066, 0.083, 0]} rotation={[0, 0, 1]}>
        <Rod
          at={[0.062, 0, 0]}
          radius={0.066}
          height={0.002}
          color="#d9dcde"
          metal={0.8}
          rough={0.3}
        />
      </group>
    </>
  ),
  noodlebag: () => (
    <>
      <Packet
        size={[0.17, 0.27]}
        color="#2f6db0"
        text="NUDELN"
        ink="#fff6d6"
        label="#c93a2f"
        rough={0.2}
      />
      {[-0.03, 0.03].map((x) => (
        <Rod
          key={x}
          at={[x, 0.008, -0.17]}
          radius={0.005}
          height={0.04}
          rotation={[Math.PI / 2, 0, x * 16]}
          color="#e8c66a"
        />
      ))}
    </>
  ),
  cap: () => (
    <>
      {/* Larger than a real one, or nobody would find it. */}
      <Rod
        at={[0, 0.012, 0]}
        radius={0.052}
        top={0.043}
        height={0.022}
        color="#c9a33a"
        metal={0.8}
        rough={0.3}
        sides={21}
      />
      <Rod
        at={[0, 0.024, 0]}
        radius={0.034}
        height={0.002}
        color="#1f5b3a"
        rough={0.35}
      />
      <Block
        at={[0, 0.0255, 0]}
        size={[0.03, 0.002, 0.03]}
        color="#f1ead2"
        round={0.001}
        turn={Math.PI / 4}
      />
    </>
  ),
  kibble: () => (
    <>
      <Packet
        size={[0.24, 0.34]}
        color="#b8472e"
        text="KNUSPER"
        ink="#ffffff"
        label="#8f3320"
      />
      {[
        [-0.06, -0.21],
        [0.01, -0.225],
        [0.05, -0.2],
        [0.09, -0.23],
      ].map(([x, z]) => (
        <Rod
          key={x}
          at={[x, 0.007, z]}
          radius={0.012}
          height={0.01}
          color="#8a5b34"
          rough={0.95}
        />
      ))}
    </>
  ),
  crickets: () => (
    <>
      <Packet
        size={[0.19, 0.26]}
        color="#5e7a3a"
        text="GRILLEN"
        ink="#ffffff"
        label="#3e5426"
      />
      {[
        [-0.04, -0.165],
        [0.05, -0.175],
      ].map(([x, z]) => (
        <group key={x} position={[x, 0.008, z]} rotation={[0, x * 20, 0]}>
          <Ball
            at={[0, 0, 0]}
            size={[0.018, 0.007, 0.007]}
            color="#7d5a2c"
            rough={0.6}
          />
          {[-1, 1].map((side) => (
            <Rod
              key={side}
              at={[-0.012, 0.004, side * 0.01]}
              radius={0.0015}
              height={0.024}
              rotation={[side * 0.6, 0, 0.9]}
              color="#5f431f"
            />
          ))}
        </group>
      ))}
    </>
  ),
  pouch: () => (
    <>
      <Packet
        size={[0.14, 0.18]}
        color="#5b7f45"
        text="Ragout"
        ink="#ffffff"
        label="#3f5f30"
        rough={0.25}
      />
      <Ball
        at={[0.02, 0.004, -0.115]}
        size={[0.03, 0.004, 0.018]}
        color="#7a4a26"
        rough={0.3}
      />
    </>
  ),
  tray: () => (
    <Tray size={[0.22, 0.17]} color="#e9ece6">
      <Print
        at={[0, 0.0135, 0.03]}
        size={[0.16, 0.04]}
        text="ROH + BIO"
        ink="#ffffff"
        paper="#5f8d45"
        flat
      />
      <Ball
        at={[-0.05, 0.013, -0.045]}
        size={[0.035, 0.003, 0.02]}
        color="#b4504a"
        rough={0.25}
      />
    </Tray>
  ),
  tube: () => (
    <group rotation={[0, 0.5, 0]}>
      <Block
        at={[0, 0.009, 0]}
        size={[0.19, 0.012, 0.035]}
        color="#ef8f7a"
        rough={0.25}
        round={0.005}
      />
      <Print
        at={[-0.01, 0.0155, 0]}
        size={[0.11, 0.0275]}
        text="Schlabbini"
        ink="#ffffff"
        paper="#d9604f"
        flat
      />
      {/* Rolled up from behind, for the last bit. */}
      <Rod
        at={[-0.095, 0.017, 0]}
        radius={0.013}
        height={0.036}
        rotation={[Math.PI / 2, 0, 0]}
        color="#ef8f7a"
        rough={0.25}
      />
      <Block
        at={[0.125, 0.007, 0.03]}
        size={[0.03, 0.004, 0.035]}
        color="#ef8f7a"
        rough={0.25}
        round={0.001}
        turn={0.6}
      />
    </group>
  ),
  wrap: () => (
    <group rotation={[0, 0.2, 0]}>
      <Block
        at={[0, 0.008, 0]}
        size={[0.28, 0.008, 0.2]}
        color="#cfe0e6"
        rough={0.12}
        round={0.003}
      />
      {[0, 1, 2, 3, 4, 5, 6].flatMap((column) =>
        [0, 1, 2, 3, 4].map((row) => {
          // Somebody has started already.
          const isPopped = (column * 3 + row * 5) % 7 < 2
          return (
            <Ball
              key={`${column}-${row}`}
              at={[column * 0.037 - 0.111, 0.012, row * 0.037 - 0.074]}
              size={[0.015, isPopped ? 0.003 : 0.012, 0.015]}
              color={isPopped ? '#b4c6cd' : '#e9f4f7'}
              rough={0.08}
            />
          )
        }),
      )}
      <Rod
        at={[-0.135, 0.028, 0]}
        radius={0.024}
        height={0.2}
        rotation={[Math.PI / 2, 0, 0]}
        color="#d8e8ed"
        rough={0.12}
      />
    </group>
  ),
  shampoo: () => (
    <group position={[0, 0.05, 0]} rotation={[0, 0.35, 1.5]}>
      <group position={[0, -0.1, 0]}>
        <Turned outline={SHAMPOO} color="#4aa3a0" rough={0.25} />
        <Rod
          at={[0, 0.21, 0]}
          radius={0.024}
          height={0.035}
          color="#f3f3ee"
          rough={0.35}
        />
        <Rod
          at={[0, 0.085, 0]}
          radius={0.0508}
          height={0.09}
          color="#f0ead8"
          rough={0.5}
        />
        <Rod
          at={[0, 0.085, 0]}
          radius={0.0512}
          height={0.02}
          color="#e58f52"
          rough={0.5}
        />
      </group>
    </group>
  ),
  cup: () => (
    <>
      <Turned outline={CUP} color="#f4f1e8" rough={0.6} />
      <Rod
        at={[0, 0.072, 0]}
        radius={0.0425}
        top={0.0478}
        height={0.055}
        color="#8a5c38"
        rough={0.95}
      />
      <Rod
        at={[0, 0.147, 0]}
        radius={0.056}
        top={0.05}
        height={0.014}
        color="#2b2624"
        rough={0.35}
      />
    </>
  ),
} satisfies Partial<Record<PieceId, () => ReactNode>>

/** On a piece of kitchen paper, because nobody wanted to touch it. */
const Leftovers = () => (
  <>
    <Block
      at={[0, 0.004, 0]}
      size={[0.2, 0.005, 0.2]}
      color="#f2f0ea"
      rough={1}
      round={0.002}
      turn={0.3}
    />
    <Ball
      at={[0, 0.02, 0]}
      size={[0.075, 0.034, 0.066]}
      color="#d9b45c"
      rough={0.8}
    />
    {[0, 1, 2, 3, 4, 5].map((index) => (
      <Ball
        key={index}
        at={[
          Math.cos(index * 1.05) * 0.055,
          0.022 + (index % 2) * 0.012,
          Math.sin(index * 1.05) * 0.05,
        ]}
        size={[0.024, 0.014, 0.018]}
        color={index % 3 ? '#e3c578' : '#8a5a2c'}
        rough={0.8}
      />
    ))}
  </>
)
