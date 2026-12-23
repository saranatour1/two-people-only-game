import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  BINS,
  BINS_AT,
  PIECES,
  ROW,
  isNear,
  isPiece,
  pileAt,
} from '../../../../convex/lib/trash'
import type { BinId, PieceId } from '../../../../convex/lib/trash'
import { TrashIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { FIXED } from '../../world/levels'
import type { Block } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { walker } from '../../world/walker'
import { handsFree } from '../feature'
import type { Additions, FeatureGame } from '../feature'
import { BIN_PLACES, GLASS, WHEELED, inFront } from './places'
import { BinPicker } from './picker'
import { lid } from './sound'
import { capital } from '~/lib/format'
import { useHome } from '../../use-home'

const Scene = lazy(() => import('./scene'))
const Town = lazy(() => import('./town'))

const NOTICE_MS = 5_000
/** Herr Brammer takes longer to read. */
const SAID_MS = 9_000
const BEND_MS = 900
/** Close enough to a bin to mean that one. */
const BIN_REACH = 1.4

/** One piece on its own, and the crate with one on top that comes next. */
export const PIECE = 'piece-'
export const CRATE = 'crate-'
function holds(carrying: string | null | undefined) {
  for (const prefix of [PIECE, CRATE]) {
    const id = carrying?.startsWith(prefix) && carrying.slice(prefix.length)
    if (id && isPiece(id)) return { piece: id, all: prefix === CRATE }
  }
  return null
}

/** The pile, without what somebody holds on its own. */
function without(
  pile: ReadonlyArray<PieceId>,
  ...hands: ReadonlyArray<ReturnType<typeof holds>>
) {
  const left = [...pile]
  for (const held of hands) {
    const index = held && !held.all ? left.indexOf(held.piece) : -1
    if (index >= 0) left.splice(index, 1)
  }
  return left
}

const BLOCKS: ReadonlyArray<Block> = [
  ...WHEELED.map(({ x, z }) => ({ x, z, w: 0.76, d: 0.7 })),
  { x: GLASS.x, z: GLASS.z, w: 1.9, d: 1.5 },
]

export function useTrash(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const at = game ? { householdId: game.house._id } : 'skip'
  const trash = useHome('trash', at)
  const settled = useHome('settle', at)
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

  const mine = holds(game?.carrying)
  const theirs = holds(game?.partner?.spot?.carrying)
  const pile = trash ? pileAt(trash, now).pile : []
  // Somebody else may have dealt with it in the meantime.
  const gone = Boolean(trash && mine && !pile.includes(mine.piece))
  const [next] = mine?.all ? without(pile, theirs) : []
  useEffect(() => {
    if (gone) latest.current?.carry(next ? CRATE + next : null)
  }, [gone, next])

  if (!game || !trash) return null
  const { run, carrying, place } = game
  const wrong = trash.wrong ?? []
  // Whoever has the crate has everything.
  const lying = mine?.all || theirs?.all ? [] : without(pile, mine, theirs)

  const drop = (piece: PieceId, bin: BinId) =>
    void run(async () => {
      const { right } = await sort({ piece, bin })
      const [after] = mine?.all
        ? without(pile, { piece, all: false }, theirs)
        : []
      latest.current?.carry(after ? CRATE + after : null)
      lid(right)
      // The end of a row is Herr Brammer's to announce.
      setTold(
        right && trash.row === ROW - 1
          ? null
          : `${right ? 'Right.' : 'Wrong.'} ${PIECES[piece].why}`,
      )
    })

  const spots: Array<Spot> = []
  const free = game.doing.state === 'free'
  if (place === 'flat' && free && !game.seat && !carrying && lying.length > 0)
    spots.push({
      ...FIXED.trash,
      id: 'take-down',
      label: 'Take the trash out',
      run: () => {
        game.pose('bend')
        setTimeout(() => latest.current?.pose(null), BEND_MS)
        game.carry(CRATE + lying[0])
        setTold('The bins are outside, by your front door.')
      },
    })
  if (place === 'flat' && free && mine)
    spots.push({
      ...FIXED.trash,
      id: 'put-back',
      label: 'Put it back',
      run: () => game.carry(null),
    })
  if (place === 'town' && free)
    BIN_PLACES.forEach((place) => {
      const bin = place.id
      const at = {
        ...inFront(place, bin === 'glass' ? 0.9 : 0.4),
        y: 1.45,
        reach: BIN_REACH,
        group: `bin-${bin}`,
        name: BINS[bin].name,
      }
      // With a piece in your hands, the picker at the bottom asks.
      if (!mine && handsFree(carrying))
        wrong.forEach(({ piece, bin: of }, index) => {
          if (of !== bin) return
          spots.push({
            ...at,
            id: `out-${index}`,
            label: `Take out the ${PIECES[piece].name}`,
            run: () =>
              void run(async () => {
                await takeOut({ piece, bin })
                latest.current?.carry(PIECE + piece)
              }),
          })
        })
    })

  const { said } = trash
  const isAsked = mine && free && place === 'town' && isNear(walker)
  return {
    spots,
    scenes: {
      flat: <Scene pile={lying} />,
      town: <Town wrong={wrong} warned={Boolean(trash.warned)} />,
    },
    blocks: { town: BLOCKS },
    pins: mine
      ? [
          {
            id: 'bins',
            name: 'Bins',
            detail: 'By your front door',
            Icon: TrashIcon,
            ...BINS_AT,
            y: 5,
            strong: true,
          },
        ]
      : [],
    icon:
      // Once somebody has lost a round over it, the list says who.
      place === 'flat' &&
      free &&
      !mine &&
      lying.length > 0 &&
      !settled?.owes.some(({ job }) => job === 'trash')
        ? {
            label: 'Take the trash out',
            detail: `${lying.length} ${lying.length === 1 ? 'piece' : 'pieces'} by the kitchen bin`,
            Icon: TrashIcon,
            run: () => setTold('It is by the bin, at the end of the kitchen.'),
          }
        : null,
    panel: isAsked ? (
      <BinPicker
        piece={capital(PIECES[mine.piece].name)}
        left={mine.all ? without(pile, theirs).length : 1}
        onPick={(bin) => drop(mine.piece, bin)}
        onClose={() => game.carry(null)}
      />
    ) : null,
    notice: told ?? (said && now - said.at < SAID_MS ? said.text : null),
  }
}
