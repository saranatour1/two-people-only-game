import { BINS, BINS_AT } from '../../../../convex/lib/trash'
import type { BinId, Wrong } from '../../../../convex/lib/trash'
import { Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { PieceBody } from './pieces'
import { BIN_LOOKS, LID, TURN, along } from './places'

/** The bins of the house, with whatever is in the wrong one on top. */
export default function Town({
  wrong,
  warned,
}: {
  wrong: ReadonlyArray<Wrong>
  warned: boolean
}) {
  return (
    <group position={[BINS_AT.x, 0, BINS_AT.z]} rotation={[0, TURN, 0]}>
      {BIN_LOOKS.map(({ id, color }, index) => (
        <group key={id} position={[along(index), 0, 0]}>
          <Bin id={id} color={color} />
          {/* It does not fit, as if the bin knew. */}
          {wrong
            .filter(({ bin }) => bin === id)
            .slice(0, 3)
            .map(({ piece }, place) => (
              <group
                key={place}
                position={[0, LID + place * 0.1, 0.05]}
                rotation={[0.12, 0.3 + place * 1.1, 0.1]}
                scale={1.4}
              >
                <PieceBody id={piece} />
              </group>
            ))}
        </group>
      ))}
      {warned && <Warning />}
    </group>
  )
}

const BODY = '#43494b'

function Bin({ id, color }: { id: BinId; color: string }) {
  return (
    <>
      <Block
        at={[0, 0.52, 0]}
        size={[0.5, 0.88, 0.56]}
        color={BODY}
        rough={0.6}
        round={0.05}
      />
      <Block
        at={[0, 0.95, 0]}
        size={[0.58, 0.1, 0.66]}
        color={BODY}
        rough={0.6}
        round={0.03}
      />
      <Block
        at={[0, 1.035, 0.01]}
        size={[0.6, 0.09, 0.7]}
        color={color}
        rough={0.45}
        round={0.04}
      />
      <Rod
        at={[0, 1, -0.36]}
        radius={0.018}
        height={0.46}
        rotation={[0, 0, Math.PI / 2]}
        color={BODY}
      />
      {[-0.25, 0.25].map((x) => (
        <Rod
          key={x}
          at={[x, 0.1, -0.24]}
          radius={0.1}
          height={0.06}
          rotation={[0, 0, Math.PI / 2]}
          color="#1b1d1e"
          rough={0.9}
        />
      ))}
      <mesh position={[0, 0.72, 0.2815]}>
        <planeGeometry args={[0.44, 0.11]} />
        <meshStandardMaterial map={sign(BINS[id].name)} roughness={0.5} />
      </mesh>
    </>
  )
}

/** Between two windows. Herr Brammer has a laminator. */
const Warning = () => (
  <group position={[1.4, 1.95, -0.4]}>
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
