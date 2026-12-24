import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { Block } from '../../world/parts'
import { Person } from '../../world/person'
import { Bubble } from '../people/bubble'
import { ENVELOPE, QUAST, SHOEBOX } from './places'

const INSPECTOR: Look = {
  ...inOriginalColors('swirl', 'cardigan'),
  skin: 'lilac',
  hair: 'gray',
  top: 'navy',
  bottom: 'gray',
  shoes: 'black',
  glasses: 'square',
  height: 2,
}

export default function HomeScene({
  papers,
  envelope,
  asks,
}: {
  /** How full the shoebox is, from 0 to 12. */
  papers: number
  /** The return lies on top, ready to go. */
  envelope: boolean
  /** The inspector is here. This is what she wants to know. */
  asks: string | null
}) {
  return (
    <>
      <Shoebox papers={papers} envelope={envelope} />
      {asks !== null && (
        <>
          <Person
            look={INSPECTOR}
            // Yes, that one.
            carrying={ENVELOPE}
            motion={() => ({
              ...QUAST,
              speed: 0,
              crouching: false,
              doing: null,
            })}
          />
          <group position={[QUAST.x, 0, QUAST.z]}>
            <Bubble
              speech={{
                id: 'quast',
                says: asks,
                feels: 'cross',
                liked: false,
                count: 0,
              }}
              y={2}
            />
          </group>
        </>
      )}
    </>
  )
}

/** Everybody has one. Nobody has ever seen the shoes. */
function Shoebox({ papers, envelope }: { papers: number; envelope: boolean }) {
  return (
    <group
      position={[SHOEBOX.x, 0, SHOEBOX.z]}
      rotation={[0, Math.PI / 2 - 0.08, 0]}
    >
      {/* Open at the top, so four sides and a floor. */}
      <Block at={[0, 0.01, 0]} size={[0.3, 0.02, 0.5]} color="#a4532f" />
      {[-0.14, 0.14].map((x) => (
        <Block
          key={x}
          at={[x, 0.1, 0]}
          size={[0.02, 0.2, 0.5]}
          color="#c96a3d"
          rough={0.9}
          round={0.004}
        />
      ))}
      {[-0.24, 0.24].map((z) => (
        <Block
          key={z}
          at={[0, 0.1, z]}
          size={[0.3, 0.2, 0.02]}
          color="#c96a3d"
          rough={0.9}
          round={0.004}
        />
      ))}
      {Array.from({ length: papers }, (_, index) => (
        <Block
          key={index}
          at={[
            Math.sin(index * 2.3) * 0.05,
            0.17 + (index % 4) * 0.022 + index * 0.004,
            -0.19 + index * 0.034,
          ]}
          size={[0.13 + (index % 3) * 0.03, 0.2 + (index % 5) * 0.035, 0.004]}
          turn={Math.sin(index * 5.1) * 0.3}
          tilt={Math.sin(index * 3.7) * 0.35}
          color={['#fbf8ef', '#efe8d6', '#f7f3f3', '#e9eef0'][index % 4]}
          rough={0.95}
          round={0.001}
        />
      ))}
      {envelope && (
        <Block
          at={[0.02, 0.23, 0]}
          size={[0.3, 0.02, 0.42]}
          turn={0.2}
          tilt={0.06}
          color="#d9b77d"
          rough={0.95}
          round={0.004}
        />
      )}
    </group>
  )
}
