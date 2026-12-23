import type { PieceId } from '../../../../convex/lib/trash'
import { Block } from '../../world/parts'
import { PieceBody } from './pieces'

const GREEN = '#3f7f56'

/** Everything in one crate, with the piece whose turn it is on top. */
export const Crate = ({ id }: { id: PieceId }) => (
  <group>
    <Block at={[0, 0.02, 0]} size={[0.44, 0.03, 0.32]} color={GREEN} />
    {[-1, 1].map((side) => (
      <group key={side}>
        <Block
          at={[side * 0.215, 0.11, 0]}
          size={[0.02, 0.2, 0.32]}
          color={GREEN}
        />
        <Block
          at={[0, 0.11, side * 0.155]}
          size={[0.44, 0.2, 0.02]}
          color={GREEN}
        />
      </group>
    ))}
    <Block
      at={[0, 0.1, 0]}
      size={[0.4, 0.1, 0.28]}
      color="#8a8377"
      rough={1}
      round={0.04}
    />
    <group position={[0, 0.17, 0]} rotation={[0.1, 0.3, 0.08]}>
      <PieceBody id={id} />
    </group>
  </group>
)
