import { lazy } from 'react'
import { PIECES, PIECE_IDS } from '../../../../convex/lib/trash'
import type { PieceId } from '../../../../convex/lib/trash'
import type { Feature } from '../feature'
import { TrashIcon } from '../../ui/icons'
import { CRATE, PIECE, useTrash } from './use-trash'
import { capital } from '~/lib/format'

const Body = lazy(async () => {
  const { PieceBody } = await import('./pieces')
  return { default: PieceBody }
})
const Crate = lazy(async () => {
  const { Crate } = await import('./held')
  return { default: Crate }
})
const TO_THE_BINS = 'The bins are outside, by your front door.'
const single = (id: PieceId) => ({
  name: capital(PIECES[id].name),
  hint: TO_THE_BINS,
  Icon: TrashIcon,
  putBack: 'Put it back',
  width: id === 'cardboard' ? 0.4 : id === 'pizza' ? 0.34 : 0.2,
  Body: () => <Body id={id} />,
})
const crate = (id: PieceId) => ({
  name: 'The trash',
  hint: TO_THE_BINS,
  Icon: TrashIcon,
  putBack: 'Put it back',
  width: 0.46,
  Body: () => <Crate id={id} />,
})

/** Mülltrennung: five bins outside, and a caretaker who looks into all of them. */
export const trash: Feature = {
  use: useTrash,
  items: Object.fromEntries(
    PIECE_IDS.flatMap((id) => [
      [PIECE + id, single(id)],
      [CRATE + id, crate(id)],
    ]),
  ),
}
