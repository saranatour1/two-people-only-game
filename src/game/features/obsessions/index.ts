import { createElement, lazy } from 'react'
import { OBSESSIONS } from '../../../../convex/lib/obsessions'
import type { Feature } from '../feature'
import { heldAt } from './places'
import { useObsessions } from './use-obsessions'

const PieceBody = lazy(() => import('./pieces'))

/** Collecting things you do not need, and showing them off. */
export const obsessions: Feature = {
  use: useObsessions,
  items: Object.fromEntries(
    OBSESSIONS.flatMap(({ pieces }) =>
      pieces.map(({ id }) => [
        id,
        {
          width: heldAt(id).width,
          Body: () =>
            createElement(
              'group',
              { position: [0, heldAt(id).lift, -0.05] },
              createElement(PieceBody, { id }),
            ),
        },
      ]),
    ),
  ),
}
