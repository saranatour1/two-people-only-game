import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BINS, BINS_AT } from '../../../../convex/lib/trash'
import type { Wrong } from '../../../../convex/lib/trash'
import { Baked } from '../../world/baked'
import { Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { PieceBody } from './pieces'
import { BIN_PLACES, GLASS_TOP, LID_HEIGHT_M, WALL_FACES } from './places'

/** The bins outside, with whatever is in the wrong one on top. */
export default function Town({
  wrong,
  warned,
}: {
  wrong: ReadonlyArray<Wrong>
  warned: boolean
}) {
  return (
    <>
      <Baked>
        {BIN_PLACES.map(({ id, x, z, turn, body, lid }) => (
          <group key={id} position={[x, 0, z]} rotation={[0, turn, 0]}>
            {id === 'glass' ? (
              <Container body={body} lid={lid} />
            ) : (
              <Wheeled name={BINS[id].name} body={body} lid={lid} />
            )}
          </group>
        ))}
      </Baked>
      {BIN_PLACES.map(({ id, x, z, turn }) => (
        <group key={id} position={[x, 0, z]} rotation={[0, turn, 0]}>
          {/* It does not fit, as if the bin knew. */}
          {wrong
            .filter(({ bin }) => bin === id)
            .slice(0, 3)
            .map(({ piece }, place) => (
              <group
                key={place}
                position={[
                  0,
                  (id === 'glass' ? GLASS_TOP : LID_HEIGHT_M) + place * 0.1,
                  0.05,
                ]}
                rotation={[0.12, 0.3 + place * 1.1, 0.1]}
                scale={1.4}
              >
                <PieceBody id={piece} />
              </group>
            ))}
        </group>
      ))}
      {warned && (
        <group
          position={[BINS_AT.x, 0, BINS_AT.z]}
          rotation={[0, WALL_FACES, 0]}
        >
          <Warning />
        </group>
      )}
    </>
  )
}

/** Narrower at the foot, so that empty ones fit into each other. */
const tapered = (() => {
  const [width, height, depth] = [0.55, 0.88, 0.64]
  const shape = new RoundedBoxGeometry(width, height, depth, 3, 0.05)
  const at = shape.getAttribute('position')
  for (let i = 0; i < at.count; i++) {
    const down = 0.5 - at.getY(i) / height
    at.setX(i, at.getX(i) * (1 - down * 0.16))
    // The back stays straight, over the wheels.
    if (at.getZ(i) > 0) at.setZ(i, at.getZ(i) * (1 - down * 0.32))
  }
  shape.computeVertexNormals()
  return shape
})()

type Colors = { body: string; lid: string }

/** A 120 litre Mülltonne. */
function Wheeled({ name, body, lid }: Colors & { name: string }) {
  return (
    <>
      <mesh geometry={tapered} position={[0, 0.5, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={body} roughness={0.6} />
      </mesh>
      {/* The rim the lorry lifts it by. */}
      <Block
        at={[0, 0.93, 0.01]}
        size={[0.6, 0.05, 0.7]}
        color={body}
        rough={0.6}
      />
      <Block
        at={[0, 0.985, 0.01]}
        size={[0.6, 0.06, 0.72]}
        color={lid}
        rough={0.45}
        round={0.03}
      />
      <Block
        at={[0, 1.03, -0.01]}
        size={[0.5, 0.1, 0.58]}
        color={lid}
        rough={0.45}
        round={0.05}
      />
      <Block
        at={[0, 0.975, 0.38]}
        size={[0.2, 0.03, 0.05]}
        color={lid}
        rough={0.45}
      />
      <Rod
        at={[0, 0.97, -0.41]}
        radius={0.018}
        height={0.48}
        rotation={[0, 0, Math.PI / 2]}
        color={body}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            at={[side * 0.22, 0.955, -0.37]}
            size={[0.04, 0.05, 0.1]}
            color={body}
            rough={0.6}
          />
          <Rod
            at={[side * 0.27, 0.1, -0.27]}
            radius={0.1}
            height={0.06}
            rotation={[0, 0, Math.PI / 2]}
            color="#1b1d1e"
            rough={0.9}
          />
        </group>
      ))}
      <mesh position={[0, 0.7, 0.297]} rotation={[0.116, 0, 0]}>
        <planeGeometry args={[0.44, 0.11]} />
        <meshStandardMaterial map={sign(name)} roughness={0.5} />
      </mesh>
    </>
  )
}

/** White, green and brown glass, each through a hole of its own. */
const HOLES = ['#f0f1ec', '#3f8f56', '#8a5a2e']

function Container({ body, lid }: Colors) {
  return (
    <>
      <Block
        at={[0, 0.72, 0]}
        size={[1.75, 1.3, 1.1]}
        color={body}
        rough={0.55}
        round={0.09}
      />
      <Block
        at={[0, 1.42, 0]}
        size={[1.6, 0.16, 0.95]}
        color={lid}
        rough={0.5}
        round={0.07}
      />
      {[-0.7, 0.7].map((x) => (
        <Block
          key={x}
          at={[x, 0.05, 0]}
          size={[0.16, 0.1, 0.9]}
          color="#26292a"
        />
      ))}
      {HOLES.map((color, index) => (
        <group key={color} position={[(index - 1) * 0.54, 1.06, 0.55]}>
          <Rod
            at={[0, 0, 0]}
            radius={0.15}
            height={0.03}
            rotation={[Math.PI / 2, 0, 0]}
            color={color}
            rough={0.5}
          />
          <Rod
            at={[0, 0, 0.012]}
            radius={0.1}
            height={0.03}
            rotation={[Math.PI / 2, 0, 0]}
            color="#0d0f0f"
            rough={1}
          />
        </group>
      ))}
      <mesh position={[0, 0.62, 0.553]}>
        <planeGeometry args={[1, 0.25]} />
        <meshStandardMaterial map={sign(BINS.glass.name)} roughness={0.5} />
      </mesh>
    </>
  )
}

/** Between two windows. Herr Brammer has a laminator. */
const Warning = () => (
  <group position={[1.22, 1.95, -0.4]}>
    <Block
      at={[0, 0, 0]}
      size={[1.5, 0.74, 0.02]}
      color="#fbfaf4"
      rough={0.2}
      round={0.006}
    />
    {(
      [
        ['MÜLL TRENNEN!', 0.15, '#b3261e'],
        ['gez. Brammer', -0.17, '#222222'],
      ] as const
    ).map(([text, y, ink]) => (
      <mesh key={text} position={[0, y, 0.0115]}>
        <planeGeometry args={[1.28, 0.32]} />
        <meshStandardMaterial
          map={sign(text, ink, '#fbfaf4')}
          roughness={0.2}
        />
      </mesh>
    ))}
  </group>
)
