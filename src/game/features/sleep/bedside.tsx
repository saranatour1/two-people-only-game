import type { BagSize, FindKind } from '../../../../convex/lib/sleep'
import { BAG_SPOT, IN_PILE, PILES, gnomeAt } from './places'
import { BottleBag, Found } from './things'

/** Nobody puts things down straight. */
const UNTIDY_TURNS = [0.25, -0.2, -0.3, 0.15]

/** What waits in the bedroom, and the bag by the door. */
export default function Bedside({
  piles,
  gnomes,
  bag,
}: {
  piles: ReadonlyArray<{ of: 0 | 1; pile: ReadonlyArray<FindKind> }>
  gnomes: number
  bag: BagSize | null
}) {
  return (
    <>
      {piles.map(({ of, pile }) => (
        <group key={of} position={[PILES[of].x, 0, PILES[of].z]}>
          {/* The latest ones. What else there is, the list says. */}
          {pile.slice(-IN_PILE.length).map((kind, index) => (
            <group
              key={index}
              position={[IN_PILE[index].x, 0, IN_PILE[index].z]}
              rotation={[0, UNTIDY_TURNS[index], 0]}
              // Coins would get lost, and a box takes the room of the others.
              scale={kind === 'coins' ? 1.7 : kind === 'box' ? 0.75 : 1}
            >
              {kind === 'flower' ? (
                // Lies there, like someone just put it down.
                <group position={[0.17, 0.03, 0]} rotation={[0, 0, 1.45]}>
                  <Found kind={kind} />
                </group>
              ) : (
                <Found kind={kind} />
              )}
            </group>
          ))}
        </group>
      ))}
      {Array.from({ length: gnomes }, (_, index) => (
        <group
          key={index}
          position={[gnomeAt(index).x, 0, gnomeAt(index).z]}
          rotation={[0, 0.5 - index * 0.2, 0]}
        >
          <Found kind="gnome" />
        </group>
      ))}
      {bag !== null && (
        <group
          position={[BAG_SPOT.x, 0, BAG_SPOT.z]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <BottleBag size={bag} />
        </group>
      )}
    </>
  )
}
