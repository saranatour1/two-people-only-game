import { createElement, lazy } from 'react'
import { OBSESSIONS } from '../../../../convex/lib/obsessions'
import type { Feature } from '../feature'
import { useObsessions } from './use-obsessions'

const PieceBody = lazy(() => import('./pieces'))
/** How far apart the hands are around most of them. */
const WIDTH = 0.26

/** Collecting things you do not need, and showing them off. */
export const obsessions: Feature = {
  use: useObsessions,
  items: Object.fromEntries(
    OBSESSIONS.flatMap(({ pieces }) =>
      pieces.map(({ id }) => [
        id,
        { width: WIDTH, Body: () => createElement(PieceBody, { id }) },
      ]),
    ),
  ),
}
