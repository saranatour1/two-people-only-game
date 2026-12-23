import type { ReactNode } from 'react'
import type { ThingId } from '../../../../convex/lib/people'
import { Ball, Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'

/** What you carry for the townspeople, held at its middle from below. */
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

/** Half a metre wide, sitting on its own middle. */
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

/** The little things that lie around in town, standing on the ground. */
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
}

/** For both browsers to draw in your hands. */
export function Thing({ id }: { id: ThingId }) {
  return THINGS[id]
}
