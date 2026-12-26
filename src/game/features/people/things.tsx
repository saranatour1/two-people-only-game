import type { ReactNode } from 'react'
import type { ThingId } from '../../../../convex/lib/errands'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { EGG_SPOTS } from './eggs'

const THINGS: Record<ThingId, ReactNode> = {
  rolls: (
    <>
      <Block
        at={[0, 0.13, 0]}
        size={[0.24, 0.26, 0.14]}
        color="#c9a273"
        rough={0.95}
        round={0.03}
      />
      <Label
        text="Backstube"
        at={[0, 0.13, 0.072]}
        width={0.18}
        ink="#6b3f1f"
        paper="#c9a273"
      />
      {[-0.06, 0.05].map((x, index) => (
        <Ball
          key={x}
          at={[x, 0.27, index * 0.03 - 0.02]}
          size={[0.05, 0.075, 0.04]}
          color="#d6a562"
          rough={0.8}
        />
      ))}
    </>
  ),
  letter: (
    <>
      <Block
        at={[0, 0.1, 0]}
        size={[0.26, 0.17, 0.008]}
        tilt={-0.35}
        color="#f4efe2"
        rough={0.9}
        round={0.003}
      />
      <Ball
        at={[0, 0.1, 0.009]}
        size={[0.018, 0.018, 0.006]}
        color="#a5302d"
        rough={0.4}
      />
    </>
  ),
  coffee: (
    <>
      <Rod
        at={[0, 0.1, 0]}
        radius={0.034}
        top={0.045}
        height={0.16}
        color="#f3efe6"
        rough={0.6}
      />
      <Rod
        at={[0, 0.1, 0]}
        radius={0.039}
        top={0.044}
        height={0.07}
        color="#8a5a34"
        rough={0.95}
      />
      <Rod
        at={[0, 0.187, 0]}
        radius={0.047}
        height={0.016}
        color="#2a2624"
        rough={0.4}
      />
    </>
  ),
  gadget: (
    <>
      <Ball
        at={[0, 0.1, 0]}
        size={[0.085, 0.1, 0.085]}
        color="#eceae4"
        rough={0.25}
      />
      <Rod
        at={[0, 0.11, 0.078]}
        radius={0.03}
        height={0.016}
        rotation={[Math.PI / 2, 0, 0]}
        color="#64d5ff"
        glow={0.9}
      />
    </>
  ),
  radio: (
    <>
      <Block
        at={[0, 0.12, 0]}
        size={[0.34, 0.22, 0.13]}
        color="#7a4a2a"
        rough={0.45}
        round={0.03}
      />
      <Block
        at={[-0.05, 0.13, 0.064]}
        size={[0.2, 0.14, 0.008]}
        color="#cdb98c"
        rough={0.95}
        round={0.003}
      />
      {[0.08, 0.16].map((y) => (
        <Rod
          key={y}
          at={[0.115, y, 0.07]}
          radius={0.022}
          height={0.02}
          rotation={[Math.PI / 2, 0, 0]}
          color="#e6dcc4"
        />
      ))}
      <Rod
        at={[0.14, 0.34, -0.03]}
        radius={0.003}
        height={0.24}
        rotation={[0, 0, -0.3]}
        color="#c9ccce"
        metal={0.9}
        rough={0.2}
      />
    </>
  ),
  card: (
    <>
      <Block
        at={[0, 0.12, 0]}
        size={[0.16, 0.22, 0.02]}
        tilt={-0.25}
        color="#dfe6ea"
        rough={0.1}
        round={0.006}
      />
      <Block
        at={[0, 0.12, 0.009]}
        size={[0.12, 0.17, 0.008]}
        tilt={-0.25}
        color="#d8a72c"
        metal={0.5}
        rough={0.25}
        round={0.004}
      />
    </>
  ),
  book: (
    <>
      <Block
        at={[0, 0.06, 0]}
        size={[0.24, 0.05, 0.17]}
        color="#4a2d5e"
        rough={0.6}
        round={0.006}
      />
      <Block
        at={[0.006, 0.06, 0.004]}
        size={[0.232, 0.038, 0.17]}
        color="#efe7d4"
        rough={0.95}
        round={0.003}
      />
      <Rod at={[0.04, 0.087, 0]} radius={0.04} height={0.002} color="#6b4a2a" />
    </>
  ),
  drops: (
    <>
      <Block
        at={[0, 0.09, 0]}
        size={[0.12, 0.16, 0.07]}
        color="#f7f7f5"
        rough={0.5}
        round={0.004}
      />
      <Block
        at={[0, 0.12, 0.034]}
        size={[0.121, 0.03, 0.004]}
        color="#b3262e"
        rough={0.5}
        round={0.001}
      />
    </>
  ),
  pumpkin: (
    <group position={[0, 0.12, 0]} scale={0.42}>
      <Pumpkin />
    </group>
  ),
  cake: (
    <>
      <Rod
        at={[0, 0.03, 0]}
        radius={0.15}
        height={0.012}
        color="#f2f2ef"
        rough={0.2}
      />
      <Rod
        at={[0, 0.085, 0]}
        radius={0.12}
        height={0.1}
        color="#5b3320"
        rough={0.85}
      />
      <Rod
        at={[0, 0.14, 0]}
        radius={0.122}
        height={0.018}
        color="#f4ecdd"
        rough={0.5}
      />
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <Ball
          key={index}
          at={[
            Math.sin(index * 1.047) * 0.085,
            0.16,
            Math.cos(index * 1.047) * 0.085,
          ]}
          size={0.016}
          color="#a01722"
          rough={0.2}
        />
      ))}
    </>
  ),
  flour: (
    <>
      <Block
        at={[0, 0.14, 0]}
        size={[0.2, 0.28, 0.12]}
        color="#efe8d8"
        rough={0.95}
        round={0.025}
      />
      <Label
        text="Mehl 405"
        at={[0, 0.15, 0.063]}
        width={0.17}
        ink="#f4efe2"
        paper="#2f5f8f"
      />
      <Block
        at={[0, 0.285, 0]}
        size={[0.19, 0.03, 0.05]}
        color="#e2d9c4"
        rough={0.95}
      />
    </>
  ),
  binoculars: (
    <>
      {[-0.05, 0.05].map((x) => (
        <group key={x}>
          <Rod
            at={[x, 0.08, 0]}
            radius={0.043}
            top={0.03}
            height={0.16}
            rotation={[-Math.PI / 2, 0, 0]}
            color="#26282a"
            rough={0.6}
          />
          <Rod
            at={[x, 0.08, 0.081]}
            radius={0.036}
            height={0.004}
            rotation={[-Math.PI / 2, 0, 0]}
            color="#7da0c4"
            rough={0.1}
            metal={0.4}
          />
        </group>
      ))}
      <Block
        at={[0, 0.085, -0.02]}
        size={[0.06, 0.03, 0.06]}
        color="#3a3d40"
        rough={0.5}
      />
    </>
  ),
  poster: (
    <>
      <Rod
        at={[0, 0.06, 0]}
        radius={0.035}
        height={0.42}
        rotation={[0, 0, Math.PI / 2]}
        color="#f4efe2"
        rough={0.9}
      />
      <Rod
        at={[0, 0.06, 0]}
        radius={0.037}
        height={0.03}
        rotation={[0, 0, Math.PI / 2]}
        color="#b3262e"
        rough={0.6}
      />
    </>
  ),
  milk: (
    <>
      <Block
        at={[0, 0.11, 0]}
        size={[0.1, 0.22, 0.09]}
        color="#e9dfc8"
        rough={0.5}
        round={0.006}
      />
      <Label
        text="Hafer"
        at={[0, 0.12, 0.047]}
        width={0.09}
        ink="#e9dfc8"
        paper="#5f7f52"
      />
      <Rod
        at={[0.02, 0.228, 0]}
        radius={0.017}
        height={0.018}
        color="#5f7f52"
        rough={0.4}
      />
    </>
  ),
  takeaway: (
    <>
      <Block
        at={[0, 0.13, 0]}
        size={[0.22, 0.26, 0.13]}
        color="#f3f1ea"
        rough={0.8}
        round={0.012}
      />
      <Label
        text="Döner"
        at={[0, 0.14, 0.067]}
        width={0.16}
        ink="#b3262e"
        paper="#f3f1ea"
      />
      {[-0.05, 0.05].map((x) => (
        <Rod
          key={x}
          at={[x, 0.29, 0]}
          radius={0.005}
          height={0.07}
          color="#f3f1ea"
        />
      ))}
    </>
  ),
  parcel: (
    <>
      <Block
        at={[0, 0.11, 0]}
        size={[0.32, 0.22, 0.24]}
        color="#b98a55"
        rough={0.95}
        round={0.006}
      />
      <Block
        at={[0, 0.11, 0]}
        size={[0.05, 0.224, 0.244]}
        color="#d8c49a"
        rough={0.4}
        round={0.003}
      />
      <Label
        text="Vorsicht"
        at={[0, 0.06, 0.1235]}
        width={0.2}
        ink="#f4efe2"
        paper="#b3262e"
      />
    </>
  ),
  bag: (
    <>
      <Ball
        at={[0, 0.05, 0]}
        size={[0.05, 0.05, 0.045]}
        color="#23262b"
        rough={0.35}
      />
      <Rod
        at={[0, 0.1, 0]}
        radius={0.008}
        top={0.024}
        height={0.05}
        color="#23262b"
        rough={0.35}
      />
    </>
  ),
  saddle: (
    <>
      <Ball
        at={[0, 0.12, -0.06]}
        size={[0.085, 0.035, 0.08]}
        color="#2a211c"
        rough={0.45}
      />
      <Ball
        at={[0, 0.12, 0.06]}
        size={[0.03, 0.026, 0.12]}
        color="#2a211c"
        rough={0.45}
      />
      <Rod
        at={[0, 0.05, -0.03]}
        radius={0.013}
        height={0.1}
        color="#c9ccce"
        metal={0.9}
        rough={0.2}
      />
    </>
  ),
  can: (
    <>
      <Rod
        at={[-0.03, 0.1, 0]}
        radius={0.085}
        top={0.075}
        height={0.2}
        color="#3f7f5c"
        rough={0.35}
      />
      <Rod
        at={[0.11, 0.13, 0]}
        radius={0.014}
        height={0.2}
        rotation={[0, 0, -0.8]}
        color="#3f7f5c"
        rough={0.35}
      />
      <Rod
        at={[0.185, 0.2, 0]}
        radius={0.018}
        top={0.036}
        height={0.03}
        rotation={[0, 0, -0.8]}
        color="#2f6147"
        rough={0.35}
      />
      <Block
        at={[-0.03, 0.26, 0]}
        size={[0.15, 0.018, 0.02]}
        color="#2f6147"
        rough={0.4}
      />
      {[-0.095, 0.035].map((x) => (
        <Rod
          key={x}
          at={[x, 0.23, 0]}
          radius={0.008}
          height={0.07}
          color="#2f6147"
        />
      ))}
    </>
  ),
}

function Label({
  text,
  at,
  width,
  ink,
  paper,
}: {
  text: string
  at: [number, number, number]
  width: number
  ink?: string
  paper?: string
}) {
  return (
    <mesh position={at}>
      <planeGeometry args={[width, width / 4]} />
      <meshStandardMaterial map={sign(text, ink, paper)} roughness={0.9} />
    </mesh>
  )
}

export function Pumpkin() {
  return (
    <>
      {Array.from({ length: 9 }, (_, index) => {
        const angle = (index / 9) * Math.PI * 2
        return (
          <Ball
            key={index}
            at={[Math.sin(angle) * 0.12, 0, Math.cos(angle) * 0.12]}
            size={[0.14, 0.19, 0.14]}
            color={index % 2 ? '#d9701e' : '#e07f2a'}
            rough={0.45}
          />
        )
      })}
      <Rod
        at={[0.01, 0.21, 0]}
        radius={0.032}
        top={0.02}
        height={0.12}
        rotation={[0.2, 0, -0.2]}
        color="#5e6b34"
        rough={0.9}
        sides={7}
      />
    </>
  )
}

export const EGG_SHAPES: Record<string, () => ReactNode> = {
  gnome: () => (
    <>
      <Rod
        at={[0, 0.14, 0]}
        radius={0.12}
        top={0.08}
        height={0.28}
        color="#31506e"
        rough={0.35}
      />
      <Ball at={[0, 0.33, 0]} size={0.075} color="#e2ab8a" rough={0.4} />
      <Ball
        at={[0, 0.285, 0.045]}
        size={[0.07, 0.085, 0.045]}
        color="#f3f0ea"
        rough={0.5}
      />
      <Ball at={[0, 0.335, 0.078]} size={0.018} color="#d98a6c" rough={0.4} />
      {[-0.028, 0.028].map((x) => (
        <Ball
          key={x}
          at={[x, 0.36, 0.066]}
          size={0.009}
          color="#1b1b1b"
          rough={0.1}
        />
      ))}
      <Rod
        at={[0, 0.5, 0]}
        radius={0.085}
        top={0.005}
        height={0.25}
        color="#b5281f"
        rough={0.35}
      />
      {[-0.06, 0.06].map((x) => (
        <Ball
          key={x}
          at={[x, 0.03, 0.09]}
          size={[0.045, 0.03, 0.07]}
          color="#3a2a20"
          rough={0.4}
        />
      ))}
      <Ball
        at={[0, 0.17, 0.095]}
        size={[0.02, 0.02, 0.01]}
        color="#d9b13a"
        metal={0.6}
        rough={0.3}
      />
    </>
  ),
  duck: () => (
    <group scale={1.5}>
      <Ball
        at={[0, 0.07, 0]}
        size={[0.075, 0.062, 0.1]}
        color="#f4c81f"
        rough={0.25}
      />
      <Ball
        at={[0, 0.1, -0.085]}
        size={[0.035, 0.03, 0.04]}
        color="#f4c81f"
        rough={0.25}
      />
      <Ball at={[0, 0.165, 0.05]} size={0.052} color="#f4c81f" rough={0.25} />
      <Ball
        at={[0, 0.155, 0.105]}
        size={[0.026, 0.01, 0.026]}
        color="#e0641c"
        rough={0.3}
      />
      {[-0.03, 0.03].map((x) => (
        <Ball
          key={x}
          at={[x, 0.18, 0.09]}
          size={0.009}
          color="#141414"
          rough={0.1}
        />
      ))}
    </group>
  ),
  cone: () => (
    <>
      <Block
        at={[0, 0.02, 0]}
        size={[0.4, 0.04, 0.4]}
        color="#26282a"
        rough={0.9}
      />
      <Rod
        at={[0, 0.39, 0]}
        radius={0.15}
        top={0.03}
        height={0.7}
        color="#e0501c"
        rough={0.5}
      />
      <Rod
        at={[0, 0.52, 0]}
        radius={0.103}
        top={0.079}
        height={0.14}
        color="#f2f2ee"
        rough={0.4}
      />
      <Rod
        at={[0, 0.27, 0]}
        radius={0.172}
        top={0.158}
        height={0.09}
        color="#3f6c4c"
        scan="teddy"
      />
      <Block
        at={[0.06, 0.15, 0.17]}
        size={[0.08, 0.26, 0.02]}
        tilt={-0.15}
        color="#3f6c4c"
        scan="teddy"
      />
    </>
  ),
  pumpkin: () => (
    <>
      <group position={[0, 0.27, 0]} scale={1.5}>
        <Pumpkin />
      </group>
      <Rod
        at={[0.42, 0.17, 0.2]}
        radius={0.012}
        height={0.34}
        color="#8a6a48"
      />
      <group position={[0.42, 0.34, 0.22]}>
        <Block at={[0, 0, -0.012]} size={[0.32, 0.1, 0.015]} color="#8a6a48" />
        <Label text="Gerlinde" at={[0, 0, 0]} width={0.3} />
      </group>
    </>
  ),
  suitcase: () => (
    <>
      <Block
        at={[0, 0.18, 0]}
        size={[0.5, 0.34, 0.17]}
        color="#8b5a33"
        rough={0.5}
        round={0.035}
      />
      {[-0.15, 0.15].map((x) => (
        <Block
          key={x}
          at={[x, 0.18, 0]}
          size={[0.035, 0.345, 0.175]}
          color="#4b2f1c"
          rough={0.5}
          round={0.006}
        />
      ))}
      <Block
        at={[0, 0.375, 0]}
        size={[0.14, 0.02, 0.03]}
        color="#4b2f1c"
        rough={0.5}
      />
      <Block
        at={[0.1, 0.36, 0.05]}
        size={[0.09, 0.012, 0.13]}
        turn={0.4}
        color="#6e1f2d"
        rough={0.6}
        round={0.003}
      />
    </>
  ),
  pawn: () => (
    <>
      <Rod
        at={[0, 0.06, 0]}
        radius={0.24}
        top={0.22}
        height={0.12}
        color="#1d1b1a"
        rough={0.25}
      />
      <Rod
        at={[0, 0.16, 0]}
        radius={0.2}
        top={0.13}
        height={0.08}
        color="#1d1b1a"
        rough={0.25}
      />
      <Rod
        at={[0, 0.42, 0]}
        radius={0.13}
        top={0.075}
        height={0.46}
        color="#1d1b1a"
        rough={0.25}
      />
      <Rod
        at={[0, 0.66, 0]}
        radius={0.14}
        height={0.04}
        color="#1d1b1a"
        rough={0.25}
      />
      <Ball at={[0, 0.79, 0]} size={0.135} color="#1d1b1a" rough={0.25} />
    </>
  ),
  bielefeld: () => (
    <>
      <Rod
        at={[0, 0.93, 0]}
        radius={0.035}
        height={1.86}
        color="#aeb4b5"
        metal={0.6}
        rough={0.4}
      />
      <Block
        at={[0.2, 2.05, 0]}
        size={[1.5, 0.42, 0.03]}
        color="#1d1b1a"
        rough={0.5}
      />
      {[0, Math.PI].map((turn) => (
        <group key={turn} position={[0.2, 2.05, 0]} rotation={[0, turn, 0]}>
          <Label
            text="Bielefeld ? km"
            at={[0, 0, 0.018]}
            width={1.44}
            ink="#1d1b1a"
            paper="#f2c521"
          />
        </group>
      ))}
    </>
  ),
  sheep: () => (
    <>
      {[
        { at: [0, 0.62, -0.05], size: [0.27, 0.27, 0.42] },
        { at: [0, 0.66, 0.22], size: [0.23, 0.24, 0.22] },
        { at: [0, 0.6, -0.34], size: [0.23, 0.23, 0.2] },
        { at: [0, 0.8, 0.36], size: [0.14, 0.19, 0.14] },
      ].map(({ at: [x, y, z], size: [w, h, d] }) => (
        <Ball
          key={z}
          at={[x, y, z]}
          size={[w, h, d]}
          color="#d6d0c4"
          scan="teddy"
          glow={0.05}
        />
      ))}
      {[-0.13, 0.13].flatMap((x) =>
        [-0.3, 0.24].map((z) => (
          <Rod
            key={`${x} ${z}`}
            at={[x, 0.22, z]}
            radius={0.03}
            top={0.045}
            height={0.44}
            color="#1f1c1b"
            rough={0.8}
          />
        )),
      )}
      <Ball
        at={[0, 0.95, 0.52]}
        size={[0.085, 0.1, 0.16]}
        color="#1f1c1b"
        rough={0.7}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball
            at={[side * 0.13, 0.97, 0.42]}
            size={[0.075, 0.025, 0.035]}
            color="#1f1c1b"
            rough={0.8}
          />
          <Ball
            at={[side * 0.07, 0.99, 0.57]}
            size={0.017}
            color="#e0b13c"
            rough={0.2}
          />
          <Rod
            at={[side * 0.07, 1.08, 0.38]}
            radius={0.028}
            top={0.018}
            height={0.17}
            rotation={[-0.9, 0, side * -0.35]}
            color="#6e6353"
            rough={0.6}
          />
          <Rod
            at={[side * 0.13, 1.06, 0.27]}
            radius={0.019}
            top={0.005}
            height={0.16}
            rotation={[-2.3, 0, side * -0.4]}
            color="#6e6353"
            rough={0.6}
          />
        </group>
      ))}
    </>
  ),
}

export function Lodger() {
  const { x, z, turn } = EGG_SPOTS.find(({ id }) => id === 'lodger')!
  const Gnome = EGG_SHAPES.gnome
  return (
    <group position={[x, 0, z]} rotation={[0, turn ?? 0, 0]}>
      <Baked>
        <Gnome />
      </Baked>
    </group>
  )
}

export function Thing({ id }: { id: ThingId }) {
  return THINGS[id]
}
