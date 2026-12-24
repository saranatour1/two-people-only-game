import { useRef } from 'react'
import type { PieceId } from '../../../../convex/lib/trash'
import { PieceBody } from './pieces'
import { PILE } from './places'

/** A bit larger than life, or nobody would know what it is. */
const PIECE_SCALE = 1.25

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

/** What waits to be taken down. */
export default function Scene({ pile }: { pile: ReadonlyArray<PieceId> }) {
  return usePlaces(pile).map(({ id, key, at }) => (
    <group
      key={key}
      position={[at.x, 0, at.z]}
      rotation={[0, at.turn, 0]}
      scale={PIECE_SCALE}
    >
      <PieceBody id={id} />
    </group>
  ))
}
