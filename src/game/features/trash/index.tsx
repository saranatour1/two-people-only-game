import { lazy } from 'react'
import { PIECE_IDS } from '../../../../convex/lib/trash'
import type { PieceId } from '../../../../convex/lib/trash'
import type { Feature } from '../feature'
import { itemOf, useTrash } from './use-trash'

const Body = lazy(async () => {
  const { PieceBody } = await import('./pieces')
  return { default: PieceBody }
})
const held = (id: PieceId) => ({
  width: id === 'cardboard' ? 0.4 : id === 'pizza' ? 0.34 : 0.2,
  Body: () => <Body id={id} />,
})

/** Mülltrennung: five bins, and a caretaker who looks into all of them. */
export const trash: Feature = {
  use: useTrash,
  items: Object.fromEntries(PIECE_IDS.map((id) => [itemOf(id), held(id)])),
}
