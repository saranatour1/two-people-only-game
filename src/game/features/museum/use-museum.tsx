import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { defaultLook } from '../../../../convex/lib/look'
import * as rules from '../../../../convex/lib/museum'
import { formatMoney } from '~/lib/format'
import { serverNow } from '../../clock'
import { OneField } from '../../ui/entry'
import { useAction } from '../../use-action'
import { useNow } from '../../use-now'
import { beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { mover } from '../../world/walker'
import { useHome } from '../../use-home'
import type { Additions, FeatureGame } from '../feature'
import { readSignal } from '../moves/moves'
import type { View } from './close-up'
import {
  PLAYS_WITHIN_M,
  BENCHES,
  BOARD,
  CAROUSEL,
  CHALKBOARD,
  CHESS,
  CLERK,
  DESK,
  DOOR,
  ENTRANCE,
  FOOT_A,
  FOOT_B,
  GLASS,
  HALL,
  HEAD_A,
  HEAD_B,
  JACK,
  LEVELS,
  OUTSIDE_MUSEUM,
  TRAINS,
  fromBoard,
} from './places'
import * as sounds from './sounds'
import { describe } from './track'

const Room = lazy(() => import('./room'))
const Town = lazy(() => import('./town'))

const NOTE_MS = 7_000
/** Whoever moved in first is teal in the whole game, and so are their pieces. */
const COLORS = ['#1b6268', '#a34f28'] as const
const DESK_COLOR = '#7b4a86'
/** Somebody who comes in later than this has missed the start of it. */
const STILL_NEWS_MS = 2_500

const EBEL = [
  '“The stairs are over there. They have been over there since 1984.”',
  '“You may look at the doll upstairs. She prefers it when you do.”',
  '“Dingley Hall has fifteen rooms. The people in the living room are new. I do not know who let them in.”',
  '“I play every evening after we close. I have not lost since the Euro.”',
]
const EBEL_PAWN =
  '“One of our chess pieces walked out. A black pawn. If you see it in the park, tell it that we are not angry.”'

export function useMuseum(game: FeatureGame | null): Additions | null {
  const state = useHome(
    'museum',
    game ? { householdId: game.house._id } : 'skip',
  )
  const enter = useMutation(api.museum.enter)
  const wind = useMutation(api.museum.wind)
  const write = useMutation(api.museum.write)
  const returnPawn = useMutation(api.museum.returnPawn)
  const newGame = useMutation(api.museum.newGame)
  const roll = useMutation(api.museum.roll)
  const move = useMutation(api.museum.move)
  const now = useNow()
  // Problems belong inside a dialog while one is open, and not behind it.
  const inSheet = useAction()
  const [note, setNote] = useState<string | null>(null)
  const [view, setView] = useState<View | null>(null)
  /** The step of the game that the board has finished acting out. */
  const [shown, setShown] = useState<string | null>(null)
  const asked = useRef(0)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])

  const place = game?.place
  const floor = rules.isFloor(place) ? place : null
  useEffect(() => {
    setView(null)
    setIsAtBoard(false)
  }, [floor])

  // Both of you hear a toy that one of you sets going.
  const { jack, train, carousel } = state?.toys ?? {}
  const isNew = (at: number | undefined, on: rules.Floor) =>
    at !== undefined && floor === on && serverNow() - at < STILL_NEWS_MS
  useEffect(() => {
    if (isNew(jack, 'museum')) sounds.rattle()
  }, [jack])
  useEffect(() => {
    if (isNew(train, 'museum-up')) sounds.whistle()
  }, [train])
  useEffect(() => {
    if (isNew(carousel, 'museum-up'))
      return sounds.musicBox(rules.TOYS.carousel.runsMs / 1000)
    // Nobody hears it on the other floors.
  }, [carousel, floor])
  const lines = state?.chalk?.text
  const wasThere = useRef(lines)
  useEffect(() => {
    if (floor === 'museum-top' && lines && lines !== wasThere.current)
      sounds.chalk()
    wasThere.current = lines
  }, [lines])

  const current = state?.game
  const step = current ? rules.stepOf(current) : null
  const isSettled = step !== null && step === shown
  const isOver = current?.winner !== undefined
  const [isAtBoard, setIsAtBoard] = useState(false)
  /** Who won, for the first moments after it. */
  const result = () => {
    if (!game || !state || current?.winner === undefined) return null
    const first = current.players[current.winner]
    const { me, partner } = game
    const name =
      first === me._id
        ? 'You'
        : first === rules.FRAU_EBEL
          ? rules.DESK_NAME
          : (partner?.name ?? 'Somebody')
    const isYours = current.players.includes(me._id)
    if (!partner || !isYours || current.players.includes(rules.FRAU_EBEL))
      return `${name} won.`
    const { [me._id]: yours = 0, [partner.id]: theirs = 0 } = state.wins ?? {}
    return `${name} won. So far: You ${yours}, ${partner.name} ${theirs}.`
  }
  const wasRunning = useRef(false)
  useEffect(() => {
    if (!isSettled) return
    if (isOver && wasRunning.current) {
      sounds.fanfare()
      setNote(result())
    }
    wasRunning.current = !isOver
  }, [isSettled, isOver])

  if (!game || !state) return null
  const { me, partner, outfit, go, run, seat } = game
  const isFree = game.doing.state === 'free'

  if (place === 'town')
    return {
      scenes: { town: <Town /> },
      spots: isFree
        ? [
            {
              id: 'museum-in',
              x: ENTRANCE.x,
              z: ENTRANCE.z,
              y: 1.9,
              reach: 3,
              label: rules.hasCard(state, now)
                ? 'Go into the Spielmuseum'
                : `Go into the Spielmuseum, ${formatMoney(rules.CARD_PRICE)}`,
              run: () =>
                void run(async () => {
                  await enter()
                  const { start } = LEVELS.museum
                  go('museum', { ...start, x: start.x + outfit * 0.9 })
                }),
            },
          ]
        : [],
    }
  if (!floor) return null

  const nameOf = (who: string) =>
    who === me._id
      ? 'You'
      : who === rules.FRAU_EBEL
        ? rules.DESK_NAME
        : (partner?.name ?? 'Nobody')
  const colorOf = (who: string) =>
    who === rules.FRAU_EBEL
      ? DESK_COLOR
      : COLORS[who === me._id ? outfit : outfit ? 0 : 1]
  const side = current ? current.players.indexOf(me._id) : -1
  const yours = side < 0 ? null : side

  const climb = (
    id: string,
    label: string,
    at: { x: number; z: number },
    to: rules.Floor,
    then: { x: number; z: number; turn: number },
  ): Spot => ({ id, ...at, y: 1.5, label, run: () => go(to, then) })

  const runs = (toy: rules.ToyId) =>
    rules.runShare(state.toys?.[toy], toy, now) !== null
  const toy = (
    id: rules.ToyId,
    label: string,
    at: Omit<Spot, 'id' | 'label' | 'run'>,
  ) =>
    runs(id)
      ? []
      : [
          {
            ...at,
            id: `museum-${id}`,
            label,
            run: () => void run(() => wind({ toy: id })),
          },
        ]

  const look = (
    at: View,
    label: string,
    spot: Omit<Spot, 'id' | 'label' | 'run'>,
  ): Spot => ({
    ...spot,
    id: `museum-look-${at}`,
    label: view === at ? 'Step back' : label,
    run: () => setView(view === at ? null : at),
  })

  const slate = {
    x: CHALKBOARD.x,
    z: CHALKBOARD.z + 0.3,
    y: 0.62,
    group: 'museum-slate',
    name: 'The blackboard',
  }

  /** Everything around the board on the first floor. */
  const boardSpots = (): Array<Spot> => {
    const at = {
      x: BOARD.x,
      z: BOARD.z,
      y: 1.1,
      reach: PLAYS_WITHIN_M,
      away: fromBoard,
      group: 'museum-game',
      name: 'Bitte nicht ärgern',
    }
    const partnerIsHere = partner?.spot?.place === 'museum-up'
    const against = partnerIsHere ? partner.name : rules.DESK_NAME
    const start = (label = `Play against ${against}`): Spot => ({
      ...at,
      id: 'museum-play',
      label,
      run: () => void run(() => newGame()),
    })
    if (!current || isOver || side < 0) return [start()]
    const them = current.players[rules.other(side)]
    const isAlone = them !== rules.FRAU_EBEL && !partnerIsHere
    // One wrong key must not end a game that somebody will come back to.
    const other =
      isAlone || (them === rules.FRAU_EBEL && partnerIsHere)
        ? [start(`Give up this game and play against ${against}`)]
        : []
    if (!isSettled) return []
    if (current.turn !== side)
      return isAlone
        ? [
            {
              ...at,
              id: 'museum-wait',
              label: `Wait for ${nameOf(them)}`,
              run: () => setNote('The board stays as it is until then.'),
            },
            ...other,
          ]
        : []
    if (current.rolled === undefined)
      return [
        {
          ...at,
          id: 'museum-roll',
          label: 'Roll',
          run: () => void run(() => roll()),
        },
        ...other,
      ]
    return rules
      .movesFor(current.pieces, side, current.rolled)
      .map(({ piece, to, ...rest }) => ({
        ...at,
        name: `You rolled a ${current.rolled}`,
        id: `museum-move-${piece}-${to}`,
        label: describe(
          { piece, to, ...rest },
          current.pieces[side],
          nameOf(them),
        ),
        run: () => void run(() => move({ piece, to })),
      }))
  }

  const spots: Record<rules.Floor, () => Array<Spot>> = {
    museum: () => [
      {
        id: 'museum-out',
        x: DOOR.x + 0.4,
        z: DOOR.z,
        y: 1.7,
        label: 'Leave',
        run: () => go('town', beside(OUTSIDE_MUSEUM, outfit)),
      },
      climb('museum-a-up', 'Go upstairs', FOOT_A, 'museum-up', HEAD_A),
      look('hall', 'Look into Dingley Hall', {
        x: HALL.x,
        z: HALL.z + 1.15,
        y: view === 'hall' ? 1.72 : 1.9,
        reach: 1.6,
      }),
      ...toy('jack', 'Pull the string', { x: JACK.x + 0.4, z: JACK.z, y: 1.9 }),
      {
        id: 'museum-ask',
        x: DESK.x + 0.4,
        z: CLERK.z,
        y: 1.6,
        reach: 1.4,
        label: `Ask ${rules.DESK_NAME}`,
        run: () => {
          const said = state.honoured ? EBEL : [EBEL_PAWN, ...EBEL]
          setNote(said[asked.current++ % said.length])
        },
      },
    ],
    'museum-up': () => [
      climb('museum-a-down', 'Go downstairs', HEAD_A, 'museum', FOOT_A),
      climb(
        'museum-b-up',
        'Go up to the yellow box',
        FOOT_B,
        'museum-top',
        HEAD_B,
      ),
      ...toy('train', 'Start the train', {
        x: TRAINS.x,
        z: TRAINS.z + TRAINS.depth / 2,
        y: 1.5,
        reach: 1.5,
      }),
      ...toy('carousel', 'Wind up the carousel', {
        ...CAROUSEL,
        y: 1.9,
        reach: 1.6,
      }),
      ...boardSpots(),
    ],
    'museum-top': () => [
      climb('museum-b-down', 'Go downstairs', HEAD_B, 'museum-up', FOOT_B),
      look('window', 'Look out over Soltau', {
        x: (GLASS.from + GLASS.to) / 2,
        z: GLASS.z + 0.3,
        y: 1.5,
        reach: 2.1,
      }),
      {
        ...slate,
        id: 'museum-write',
        label: 'Write on the blackboard',
        run: game.open,
      },
      ...(state.chalk
        ? [
            {
              ...slate,
              id: 'museum-wipe',
              label: 'Wipe it clean',
              run: () => void run(() => write({ text: '' })),
            },
          ]
        : []),
      ...(seat
        ? []
        : [
            {
              id: 'museum-sit',
              x: BENCHES[1].x,
              z: BENCHES[1].z + 0.4,
              y: 1.2,
              reach: 1.5,
              label: 'Sit down like in school',
              run: () => game.sit('museum-bench'),
            },
          ]),
      ...(state.honoured
        ? []
        : [
            {
              id: 'museum-pawn',
              ...CHESS,
              y: 1.3,
              reach: 1.7,
              label: state.foundPawn
                ? 'Put the pawn back'
                : 'Look at the empty square',
              run: async () => {
                if (!state.foundPawn)
                  setNote(
                    'One pawn is missing. There is a park by the river where nobody has looked.',
                  )
                else if (await run(() => returnPawn()))
                  setNote(
                    'It stands a little crooked, but it stands. From now on you both get in for free.',
                  )
              },
            },
          ]),
    ],
  }

  /** What the board has to say to whoever stands around it. */
  const news = (): string | null => {
    if (!isAtBoard || !current || !isSettled || isOver) return null
    const { last, turn, players, pieces, rolled } = current
    const up =
      players[turn] === me._id
        ? 'Your turn.'
        : `${nameOf(players[turn])} is up.`
    if (!last) return `Once around and home with both pieces. ${up}`
    const who = players[last.side]
    const did = `${nameOf(who)} rolled a ${last.die}`
    if (rolled !== undefined)
      return `${did}${who === me._id ? '. Which piece goes?' : ' and is thinking.'}`
    if (last.move?.kicks) {
      const victim = players[rules.other(last.side)]
      return `${did} and kicked ${victim === me._id ? 'you' : nameOf(victim)} out. ${up}`
    }
    if (last.die === 6) return `${did}, which goes again. ${up}`
    if (last.move) return up
    const waits = pieces[last.side].includes(rules.WAITING_IN_HOUSE)
    return `${did} and cannot move. ${waits ? 'Pieces come in with a 1 or a 6. ' : ''}${up}`
  }

  const signal = partner?.spot?.gesture
  const dolls = [
    { look: me.look ?? defaultLook(outfit), doing: () => mover.doing },
    ...(partner?.spot && rules.isFloor(partner.spot.place)
      ? [{ look: partner.look, doing: () => readSignal(signal).doing }]
      : []),
  ]
  const room = (
    <Room
      floor={floor}
      museum={state}
      game={{
        current,
        yours,
        colors: current
          ? [colorOf(current.players[0]), colorOf(current.players[1])]
          : [COLORS[outfit], DESK_COLOR],
        onShown: setShown,
      }}
      dolls={dolls}
      view={seat?.group === 'museum-bench' ? 'slate' : view}
      onClimb={go}
      onLeave={() => setView(null)}
      onBoard={setIsAtBoard}
    />
  )
  return {
    spots: spots[floor](),
    scenes: { [floor]: room },
    sheet: game.isOpen && floor === 'museum-top' && (
      <OneField
        title="The blackboard"
        label="In your best handwriting"
        button="Write"
        empty="The chalk is ready when you are."
        maxLength={rules.MAX_CHALK}
        problem={inSheet.problem}
        onSubmit={async (text) => {
          if (await inSheet.run(() => write({ text }))) game.close()
        }}
        onClose={game.close}
      />
    ),
    notice: note ?? news(),
  }
}
