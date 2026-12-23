import { useMutation, useQuery } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  BINS,
  BIN_IDS,
  PIECES,
  isPiece,
  pileAt,
} from '../../../../convex/lib/trash'
import type { BinId, PieceId } from '../../../../convex/lib/trash'
import { useNow } from '../../use-now'
import { FIXED } from '../../world/levels'
import type { Spot } from '../../world/spot'
import type { Additions, FeatureGame } from '../feature'
import { BINS_SPOT } from './places'
import { lid } from './sound'

const Scene = lazy(() => import('./scene'))

const NOTICE_MS = 5_000
/** Herr Brammer takes longer to read. */
const SAID_MS = 9_000
const BEND_MS = 900

const PREFIX = 'trash-'
export const itemOf = (piece: PieceId) => `${PREFIX}${piece}`
const pieceIn = (carrying: string | null | undefined): PieceId | null => {
  const id = carrying?.startsWith(PREFIX) && carrying.slice(PREFIX.length)
  return id && isPiece(id) ? id : null
}

/** What is left on the floor once one of each of these is in somebody's hands. */
function onFloor(
  pile: ReadonlyArray<PieceId>,
  held: ReadonlyArray<PieceId | null>,
) {
  const left = [...pile]
  for (const piece of held) {
    const index = piece ? left.indexOf(piece) : -1
    if (index >= 0) left.splice(index, 1)
  }
  return left
}

export function useTrash(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const trash = useQuery(
    api.trash.current,
    game ? { householdId: game.house._id } : 'skip',
  )
  const sort = useMutation(api.trash.sort)
  const takeOut = useMutation(api.trash.takeOut)
  const [told, setTold] = useState<string | null>(null)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [told])
  const latest = useRef(game)
  latest.current = game

  if (!game || !trash) return null
  const { run, carrying, partner } = game
  const mine = pieceIn(carrying)
  const pile = onFloor(pileAt(trash, now).pile, [
    mine,
    pieceIn(partner?.spot?.carrying),
  ])
  const wrong = trash.wrong ?? []

  const bend = () => {
    game.pose('bend')
    setTimeout(() => latest.current?.pose(null), BEND_MS)
  }
  const drop = (piece: PieceId, bin: BinId) =>
    void run(async () => {
      const { right } = await sort({ piece, bin })
      latest.current?.carry(null)
      lid(right)
      setTold(`${right ? 'Right.' : 'Wrong.'} ${PIECES[piece].why}`)
    })

  const spots: Array<Spot> = []
  if (game.place === 'flat' && game.doing.state === 'free' && !game.seat) {
    if (mine)
      for (const bin of BIN_IDS)
        spots.push({
          ...BINS_SPOT,
          id: `bin-${bin}`,
          label: `${BINS[bin].name}, ${BINS[bin].what}`,
          run: () => drop(mine, bin),
        })
    else if (!carrying) {
      wrong.forEach(({ piece, bin }, index) =>
        spots.push({
          ...BINS_SPOT,
          id: `out-${index}`,
          label: `Take out the ${PIECES[piece].name}`,
          run: () =>
            void run(async () => {
              await takeOut({ piece, bin })
              latest.current?.carry(itemOf(piece))
            }),
        }),
      )
      const [next] = pile
      if (next)
        spots.push({
          ...FIXED.trash,
          id: 'sort',
          label: `Sort the ${PIECES[next].name}`,
          run: () => {
            bend()
            game.carry(itemOf(next))
          },
        })
    }
  }

  const { said } = trash
  return {
    spots,
    scenes: {
      flat: <Scene pile={pile} wrong={wrong} warned={Boolean(trash.warned)} />,
    },
    notice: said && now - said.at < SAID_MS ? said.text : told,
  }
}
