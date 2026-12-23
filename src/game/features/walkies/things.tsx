import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { HOOK } from './places'

const SHELL = '#c9cdc9'
const LID = '#1b6268'
/** The same carrier as on the first day, with somebody in it who remembers. */
export function Carrier() {
  return (
    <group position={[0, -0.12, 0.06]} rotation={[0, Math.PI / 2, 0]}>
      <Block at={[0, 0.02, 0]} size={[0.34, 0.04, 0.5]} color={SHELL} />
      {[-0.16, 0.16].map((side) => (
        <Block
          key={side}
          at={[side, 0.15, 0]}
          size={[0.02, 0.26, 0.5]}
          color={SHELL}
          rough={0.5}
        />
      ))}
      <Block
        at={[0, 0.15, -0.24]}
        size={[0.34, 0.26, 0.02]}
        color={SHELL}
        rough={0.5}
      />
      <Block
        at={[0, 0.3, 0]}
        size={[0.36, 0.05, 0.52]}
        color={LID}
        rough={0.5}
        round={0.02}
      />
      <Rod
        at={[0, 0.36, 0]}
        radius={0.013}
        height={0.2}
        rotation={[Math.PI / 2, 0, 0]}
        color={LID}
      />
      {[-0.085, 0.085].map((end) => (
        <Rod
          key={end}
          at={[0, 0.34, end]}
          radius={0.013}
          height={0.05}
          color={LID}
        />
      ))}
      <Block
        at={[0, 0.15, -0.12]}
        size={[0.3, 0.24, 0.2]}
        color="#1c1a19"
        rough={1}
      />
      {[-0.12, -0.06, 0, 0.06, 0.12].map((bar) => (
        <Rod
          key={bar}
          at={[bar, 0.15, 0.24]}
          radius={0.005}
          height={0.25}
          color="#4a5254"
          metal={0.6}
          sides={8}
        />
      ))}
      {[-0.045, 0.045].map((eye) => (
        <Ball
          key={eye}
          at={[eye, 0.17, 0.01]}
          size={0.016}
          color="#d9e87c"
          glow={1.2}
        />
      ))}
    </group>
  )
}

/** Too hot, with a sleeve that does not help. */
export const Coffee = () => (
  <group position={[0, 0.04, 0]}>
    <Rod
      at={[0, 0.07, 0]}
      radius={0.032}
      top={0.043}
      height={0.14}
      color="#f1ece2"
    />
    <Rod
      at={[0, 0.07, 0]}
      radius={0.037}
      top={0.042}
      height={0.06}
      color="#8a5a36"
    />
    <Rod
      at={[0, 0.148, 0]}
      radius={0.046}
      top={0.042}
      height={0.016}
      color="#2a2624"
    />
  </group>
)

export const LEAD = '#b3322c'
/** The lead on its hook, while nobody is out with it. */
export const Hook = () => (
  <group position={[HOOK.x, HOOK.y, HOOK.z]}>
    <Baked>
      <Block
        at={[0, 0, 0]}
        size={[0.03, 0.09, 0.2]}
        color="#a87d4d"
        rough={0.6}
      />
      <Rod
        at={[0.05, -0.01, 0]}
        radius={0.008}
        height={0.08}
        rotation={[0, 0, Math.PI / 2]}
        color="#4a5254"
        metal={0.8}
      />
      {[0.13, 0.17, 0.21].map((size, index) => (
        <mesh
          key={size}
          position={[0.035 + index * 0.018, -size, 0]}
          rotation={[0, Math.PI / 2 + index * 0.12, 0]}
          scale={[0.45, 1, 1]}
          castShadow
        >
          <torusGeometry args={[size, 0.008, 8, 40]} />
          <meshStandardMaterial color={LEAD} roughness={0.7} />
        </mesh>
      ))}
    </Baked>
  </group>
)

/** Not a flower. */
export const Pile = () => (
  <group>
    <Ball at={[0, 0.025, 0]} size={[0.07, 0.03, 0.06]} color="#4a3220" />
    <Ball
      at={[0.012, 0.055, 0.004]}
      size={[0.048, 0.026, 0.042]}
      color="#543a26"
    />
    <Ball at={[0.004, 0.083, 0]} size={[0.026, 0.024, 0.024]} color="#4a3220" />
  </group>
)
