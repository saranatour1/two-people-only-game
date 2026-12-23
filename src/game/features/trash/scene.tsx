import { useRef } from 'react'
import type { PieceId, Wrong } from '../../../../convex/lib/trash'
import { Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { PieceBody } from './pieces'
import { BIN_LOOKS, BIN_X, LID, PILE } from './places'

/** A bit larger than life, or nobody would know what it is. */
const BIGGER = 1.25

/** Everything stays where it lies when something else is picked up. */
function usePlaces(pile: ReadonlyArray<PieceId>) {
  const places = useRef(new Map<string, number>())
  const seen: Partial<Record<PieceId, number>> = {}
  const keys = pile.slice(0, PILE.length).map((id) => {
    seen[id] = (seen[id] ?? 0) + 1
    return { id, key: `${id}-${seen[id]}` }
  })
  for (const key of places.current.keys())
    if (!keys.some((one) => one.key === key)) places.current.delete(key)
  return keys.map(({ id, key }) => {
    const taken = [...places.current.values()]
    const place =
      places.current.get(key) ??
      PILE.findIndex((_, index) => !taken.includes(index))
    places.current.set(key, place)
    return { id, key, at: PILE[place] }
  })
}

/** What waits to be sorted, and what is in the wrong bin. */
export default function Scene({
  pile,
  wrong,
  warned,
}: {
  pile: ReadonlyArray<PieceId>
  wrong: ReadonlyArray<Wrong>
  warned: boolean
}) {
  const lying = usePlaces(pile)
  return (
    <>
      {lying.map(({ id, key, at }) => (
        <group
          key={key}
          position={[at.x, 0, at.z]}
          rotation={[0, at.turn, 0]}
          scale={BIGGER}
        >
          <PieceBody id={id} />
        </group>
      ))}
      {BIN_LOOKS.flatMap(({ id, z }) =>
        // It does not fit, as if the bin knew.
        wrong
          .filter(({ bin }) => bin === id)
          .slice(0, 3)
          .map(({ piece }, index) => (
            <group
              key={`${id}${index}`}
              position={[BIN_X, LID + index * 0.09, z]}
              rotation={[0.12, 0.8 + index * 1.1, 0.16]}
              scale={0.95}
            >
              <PieceBody id={piece} />
            </group>
          )),
      )}
      {warned && <Warning />}
    </>
  )
}

/** Herr Brammer has a laminator. */
const Warning = () => (
  <group position={[BIN_X, 0, -1.6]} rotation={[0, 0.5, 0]}>
    <Rod at={[0, 0.02, 0]} radius={0.13} height={0.04} color="#3b3f41" />
    <Rod at={[0, 0.4, -0.022]} radius={0.014} height={0.76} color="#8a8f91" />
    <Block
      at={[0, 0.82, 0]}
      size={[0.66, 0.36, 0.014]}
      color="#fbfaf4"
      rough={0.2}
      round={0.005}
    />
    {(
      [
        ['MÜLL TRENNEN!', 0.89, '#b3261e'],
        ['gez. Brammer', 0.755, '#222222'],
      ] as const
    ).map(([text, y, ink]) => (
      <mesh key={text} position={[0, y, 0.008]}>
        <planeGeometry args={[0.6, 0.15]} />
        <meshStandardMaterial
          map={sign(text, ink, '#fbfaf4')}
          roughness={0.2}
        />
      </mesh>
    ))}
  </group>
)
