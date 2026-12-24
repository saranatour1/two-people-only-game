import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  LISTEN_AGAIN_MS,
  findObsession,
  findPavement,
  findPiece,
  isComplete,
  isGrumpy,
  obsessionWith,
} from '../../../../convex/lib/obsessions'
import { findTownsperson } from '../../../../convex/lib/townspeople'
import { BoxIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { SHARED_PLACES } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { makeMove, mover, walker } from '../../world/walker'
import type { Additions, FeatureGame } from '../feature'
import { GrumpyIcon, SpiralIcon, TagIcon } from './icons'
import { BOARD } from './places'
import type { Row } from './scene'
import { useHome } from '../../use-home'
import { onDemand } from '../../ui/on-demand'

const BoardSheet = onDemand(async () => (await import('./sheets')).BoardSheet)
const CollectionSheet = onDemand(
  async () => (await import('./sheets')).CollectionSheet,
)

const Shelf = lazy(async () => ({ default: (await import('./scene')).Shelf }))
const FreeBox = lazy(async () => ({
  default: (await import('./scene')).FreeBox,
}))
const Board = lazy(async () => ({ default: (await import('./scene')).Board }))

export type Home = NonNullable<
  FunctionReturnType<typeof api.obsessions.current>
>
const NEWS_MS = 7_000
const SULK_AGAIN_MS = 20_000

export function useObsessions(game: FeatureGame | null): Additions | null {
  const of = game ? { householdId: game.house._id } : 'skip'
  const home = useHome('obsessions', of)
  const board = useQuery(
    api.obsessions.board,
    game?.place === 'stairs' ? of : 'skip',
  )
  const takeFind = useMutation(api.obsessions.takeFind)
  const listen = useMutation(api.obsessions.listen)
  const now = useNow()
  const [atBoard, setAtBoard] = useState(false)

  const mine = game && home?.players[game.me._id]
  const grumpy = Boolean(mine && isGrumpy(mine.fedAt, now))
  const news = useNews(game, home ?? null, now)

  // It shows, until they do something else.
  const free =
    game?.doing.state === 'free' && !game.seat && !game.carrying && !game.isOpen
  const sulk = useRef((_: boolean) => {})
  sulk.current = (start) => {
    if (start && free && !mover.doing && !walker.walking) game.pose('sulk')
    if (!start && mover.doing?.id === 'sulk') game?.pose(null)
  }
  useEffect(() => {
    if (!grumpy) return
    sulk.current(true)
    const timer = setInterval(() => sulk.current(true), SULK_AGAIN_MS)
    return () => {
      clearInterval(timer)
      sulk.current(false)
    }
  }, [grumpy])

  if (!game || !home) return null
  const { place, partner, carrying, house } = game
  const openCollection = () => {
    setAtBoard(false)
    game.open()
  }
  const { find } = home
  const box = find && findPavement(find.place)
  const theirs = partner && home.players[partner.id]
  const obsession = findObsession(theirs?.obsession)
  const bargain = mine?.offers.find(({ until }) => until && until > now)
  const rows = rowsOf(game, home)

  const spots: Array<Spot> = []
  if (place === 'flat' && !game.seat) {
    // On its front, clear of what stands on it.
    const shelf = { ...SHARED_PLACES.shelf, y: 0.5, reach: 1.7 }
    if (carrying && findPiece(carrying))
      spots.push({
        ...shelf,
        id: 'collection-back',
        label: 'Put on the shelf',
        run: () => game.carry(null),
      })
    spots.push({
      ...shelf,
      id: 'collection',
      label: mine ? 'Collection' : 'Collect something',
      run: openCollection,
    })
  }
  if (place === 'stairs')
    spots.push({
      id: 'swap-board',
      x: BOARD.x + 0.5,
      z: BOARD.z,
      y: 1.15,
      label: 'Swaps',
      run: () => {
        setAtBoard(true)
        game.open()
      },
    })
  if (place === 'town' && find && box)
    spots.push({
      id: 'free-box',
      x: box.x,
      z: box.z,
      y: 1.75,
      label: 'Take it',
      run: async () => {
        if ((await game.run(() => takeFind({ id: find.id }))) && !carrying)
          game.carry(find.piece)
      },
    })
  if (
    theirs &&
    obsession &&
    !game.seat &&
    partner.doing.state === 'free' &&
    partner.spot?.place === place &&
    now - theirs.fedAt >= LISTEN_AGAIN_MS
  )
    spots.push({
      id: 'listen',
      group: 'partner',
      name: partner.name,
      x: partner.spot.x,
      z: partner.spot.z,
      y: 2.1,
      reach: 1.2,
      label: `Ask about ${obsession.name}`,
      run: () => void game.run(() => listen()),
    })

  return {
    spots,
    scenes: {
      flat: rows.length > 0 && <Shelf rows={rows} />,
      stairs: <Board pieces={board?.map(({ piece }) => piece) ?? []} />,
      town: find && box && <FreeBox piece={find.piece} x={box.x} z={box.z} />,
    },
    blocks:
      find && box ? { town: [{ x: box.x, z: box.z, w: 0.5, d: 0.6 }] } : {},
    pins:
      find && box
        ? [
            {
              id: 'free-box',
              name: 'Zu verschenken',
              detail: 'Free to take',
              Icon: BoxIcon,
              x: box.x,
              z: box.z,
            },
          ]
        : [],
    apps: [
      {
        id: 'obsession',
        // What they would call it themselves.
        label: 'Hobby',
        group: 'together',
        Icon: SpiralIcon,
        on: 'both',
        run: openCollection,
      },
    ],
    icon: bargain
      ? {
          label: 'Look at a bargain',
          detail: 'It fits your collection.',
          Icon: TagIcon,
          run: openCollection,
        }
      : grumpy
        ? {
            label: 'You are grumpy',
            detail: 'Add something new to your collection.',
            Icon: GrumpyIcon,
            run: openCollection,
          }
        : null,
    sheet: !game.isOpen ? null : atBoard ? (
      <BoardSheet
        house={house}
        mine={mine ?? null}
        board={board ?? []}
        onClose={game.close}
      />
    ) : (
      <CollectionSheet
        house={house}
        mine={mine ?? null}
        now={now}
        onCarry={(piece) => {
          game.close()
          game.carry(piece)
        }}
        onClose={game.close}
      />
    ),
    notice: news,
  }
}

/** The shelf holds one of each, minus what somebody is carrying around. */
function rowsOf({ me, house, carrying, partner }: FeatureGame, home: Home) {
  const held = partner?.spot?.carrying ?? null
  return house.players.flatMap(({ _id, name }): Array<Row> => {
    const collector = home.players[_id]
    const obsession = findObsession(collector?.obsession)
    if (!collector || !obsession) return []
    const [own, other] = _id === me._id ? [carrying, held] : [held, carrying]
    // With the same obsession, everyone takes their own.
    const others = house.players.some(
      (one) => one._id !== _id && other && home.players[one._id]?.pieces[other],
    )
      ? null
      : other
    return [
      {
        name,
        complete: isComplete(obsession, collector.pieces),
        pieces: obsession.pieces.map(({ id }) => {
          const away = [own, others].filter((one) => one === id).length
          return (collector.pieces[id] ?? 0) > away ? id : null
        }),
      },
    ]
  })
}

/** Says what happened, once, and not what happened before you came. */
function useNews(game: FeatureGame | null, home: Home | null, now: number) {
  const [shown, setShown] = useState<{ text: string; until: number } | null>(
    null,
  )
  const seen = useRef<{ flat: string; at: number; bargain?: string }>(undefined)
  const flat = game?.house._id
  const news = home?.news ?? null
  const at = news?.at ?? 0
  const mine = game && home?.players[game.me._id]
  const bargain = mine?.offers.find(({ until }) => until)
  useEffect(() => {
    if (!flat || !home) return
    const before = seen.current
    seen.current = { flat, at, bargain: bargain?.id }
    if (before?.flat !== flat) return
    // Somebody listened, at last.
    if (news?.kind === 'talk' && at > before.at && news.by === game?.me._id)
      makeMove('cheer')
    const text =
      news && at > before.at
        ? newsText(news, game!)
        : bargain && bargain.id !== before.bargain
          ? bargainText(bargain.piece)
          : null
    if (text) setShown({ text, until: Date.now() + NEWS_MS })
    // The rest changes all the time and is not news.
  }, [flat, home !== null, at, bargain?.id])
  return shown && shown.until > now ? shown.text : null
}

function newsText(news: NonNullable<Home['news']>, { house }: FeatureGame) {
  const nameOf = (id: string | undefined) =>
    house.players.find(({ _id }) => _id === id)?.name ?? 'Someone'
  const who = nameOf(news.by)
  const piece = findPiece(news.piece ?? '')?.name
  switch (news.kind) {
    case 'talk':
      return `${who}: “${news.line}”`
    case 'found':
      return news.owner === news.by
        ? `${who} found: ${piece}`
        : `${who} found something for ${nameOf(news.owner)}: ${piece}`
    case 'impulse':
      return `${who} ordered something again: ${piece}`
    case 'swapped':
      return `${who} got this in a swap: ${piece}`
    case 'complete':
      return `${who} has all the ${obsessionWith(news.piece ?? '')?.name}. Now what?`
  }
}

function bargainText(pieceId: string) {
  const seller = findTownsperson(obsessionWith(pieceId)?.expert ?? '')
  return `${seller?.name ?? 'Someone'} is selling this, but not for long: ${findPiece(pieceId)?.name}`
}
