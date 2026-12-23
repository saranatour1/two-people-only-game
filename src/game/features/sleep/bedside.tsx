import type { FindKind } from '../../../../convex/lib/sleep'
import { BAG_SPOT, GNOMES, PILES } from './places'
import { BottleBag, Found } from './things'

/** Two rows, and then on top of each other a little. */
const inPile = (index: number): [number, number, number] => [
  ((index % 3) - 1) * 0.2,
  0,
  Math.floor(index / 3) * -0.17 + 0.15,
]

/** What waits in the bedroom, and the bag by the door. */
export default function Bedside({
  piles,
  gnomes,
  bag,
}: {
  piles: ReadonlyArray<{ of: 0 | 1; pile: ReadonlyArray<FindKind> }>
  gnomes: number
  bag: boolean
}) {
  return (
    <>
      {piles.map(({ of, pile }) => (
        <group key={of} position={[PILES[of].x, 0, PILES[of].z]}>
          {pile.map((kind, index) => (
            <group
              key={index}
              position={inPile(index)}
              rotation={[0, index * 0.7 + 0.5, 0]}
              // Coins would get lost.
              scale={kind === 'coins' ? 1.7 : 1}
            >
              {kind === 'flower' ? (
                // Lies there, like someone just put it down.
                <group position={[0.15, 0.03, 0]} rotation={[0, 0, 1.45]}>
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
          position={[
            GNOMES.x + (index % 4) * 0.24,
            0,
            GNOMES.z + Math.floor(index / 4) * 0.28,
          ]}
          rotation={[0, 0.5 - index * 0.2, 0]}
        >
          <Found kind="gnome" />
        </group>
      ))}
      {bag && (
        <group
          position={[BAG_SPOT.x, 0, BAG_SPOT.z]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <BottleBag />
        </group>
      )}
    </>
  )
}
