import { useMutation } from 'convex/react'
import { lazy, useRef, useState } from 'react'
import { api } from '~/lib/api'
import {
  COLOURS,
  NOTHING,
  colourOf,
  formatLap,
  isWaiting,
} from '../../../../convex/lib/racing'
import type { Colour } from '../../../../convex/lib/racing'
import { serverNow } from '../../clock'
import { isTouch } from '../../touch'
import { FlagIcon } from '../../ui/icons'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import type { Spot } from '../../world/spot'
import { board, canStand, standAt, useRide, walker } from '../../world/walker'
import { doorstep } from '../driving/car'
import { drive, mustStopFor } from '../driving/drive'
import { limitFor } from '../driving/roads'
import { bump, door } from '../driving/sound'
import { onFoot } from '../driving/use-driving'
import type { Additions, FeatureGame } from '../feature'
import { carOfRacer, followRacers, inLot, inTown, own } from './cars'
import {
  ARRIVAL,
  BLOCKS,
  GRID,
  LOT,
  backOnRoad,
  drove,
  isAheadOf,
  newLap,
  sawDrive,
} from './course'
import { finished, go as goes, lamp } from './sound'
import { RACE_SPEEDS } from './speeds'
import { news, phaseOf } from './words'

const Race = lazy(() => import('./scene'))

const NOTICE_SHOWN_MS = 7_000
const SOFT_KNOCK_BELOW = 1.2
const STANDS_BELOW_SPEED = 0.25
const CAN_STOP_AFTER_MS = 4_000
const LAMPS_BEFORE_START = 3

const newRun = () => ({
  startsAt: undefined as number | undefined,
  mine: newLap(),
  theirs: newLap(),
  lamps: LAMPS_BEFORE_START + 1,
})
let run = newRun()
let satDownAt = 0
const lapNow = () => run.mine

export function useRacing(game: FeatureGame | null): Additions | null {
  const state = useHome(
    'racing',
    game ? { householdId: game.house._id } : 'skip',
  )
  const tellReady = useMutation(api.racing.ready)
  const tellFinish = useMutation(api.racing.finish)
  const tellLeave = useMutation(api.racing.leave)
  const now = useNow()
  const mine = colourOf(useRide()?.move)
  const [told, setTold] = useState<{ text: string } | null>(null)
  const latest = useRef({ game, state })
  latest.current = { game, state }

  const partner = game?.partner
  const others = followRacers([
    ...(partner?.spot
      ? [{ id: 'partner', spot: partner.spot, now: partner.now }]
      : []),
    ...(game?.neighbours ?? []).map(({ id, spot, live }) => ({
      id,
      spot,
      now: () => live?.() ?? spot,
    })),
  ])

  if (!game || !state) return null
  const { me, place, outfit, house, petAt } = game
  const theirs = inTown(partner?.spot)

  const tell = (text: string) => {
    const news = { text }
    setTold(news)
    setTimeout(
      () => setTold((shown) => (shown === news ? null : shown)),
      NOTICE_SHOWN_MS,
    )
  }

  const putOnGrid = (colour: Colour) => {
    Object.assign(own, GRID[colour], { speed: 0, steer: 0 })
    Object.assign(walker, GRID[colour])
  }

  const step = (
    { right, up }: { right: number; up: number },
    blocked: (x: number, z: number) => boolean,
    seconds: number,
  ) => {
    const { game, state = NOTHING } = latest.current
    if (!game || game.doing.state !== 'free')
      return standAt(doorstep('drive', canStand, own) ?? walker)
    const { startsAt } = state ?? NOTHING
    if (startsAt !== run.startsAt) run = { ...newRun(), startsAt }
    const at = serverNow()
    const phase = phaseOf(state ?? NOTHING, game.me._id, at)
    if (phase === 'countdown' || phase === 'racing') {
      const lamps = Math.max(0, Math.ceil((startsAt! - at) / 1000))
      if (lamps < run.lamps) {
        run.lamps = lamps
        if (lamps > 0) lamp()
        else goes()
      }
    }
    const drives = phase === 'racing' && !run.mine.isOver
    const hard = drive(
      own,
      drives ? { gas: up, wheel: right } : { gas: 0, wheel: 0 },
      {
        limit: limitFor(own, RACE_SPEEDS),
        stop: !drives || mustStopFor(own, onFoot(game), up),
        blocked,
      },
      seconds,
    )
    if (hard > SOFT_KNOCK_BELOW) bump(hard)
    Object.assign(walker, { x: own.x, z: own.z, turn: own.turn })
    if (!drives) return
    const them = carOfRacer('partner')
    if (them) sawDrive(run.theirs, them)
    drove(run.mine, own)
    if (!run.mine.isOver) return
    finished()
    tellFinish({ timeMs: at - startsAt! }).catch(() => undefined)
  }

  const getIn = (colour: Colour) => () => {
    if (petAt?.at === 'out' && petAt.userId === me._id)
      return tell(`Bring ${house.petName} home first. Cars are too loud.`)
    door()
    putOnGrid(colour)
    run = newRun()
    satDownAt = serverNow()
    board({
      move: `race-${colour}`,
      speed: () => Math.abs(own.speed),
      go: step,
      left: () => void tellLeave().catch(() => undefined),
    })
  }

  const getOut = () => {
    const at = doorstep('drive', canStand, own)
    if (!at) return tell('There is no room to open the door.')
    door()
    standAt(at)
  }

  const start = (alone: boolean) => () => {
    if (!mine) return
    putOnGrid(mine)
    void game.run(() => tellReady({ alone }))
  }

  const phase = phaseOf(state, me._id, now, satDownAt)
  const isStanding = Math.abs(own.speed) < STANDS_BELOW_SPEED
  const spots: Array<Spot> = []
  if (place === 'town' && game.doing.state === 'free') {
    if (!mine)
      for (const colour of inLot())
        spots.push({
          id: `race-in-${colour}`,
          ...LOT[colour],
          y: 1.95,
          reach: 2.4,
          label: `Get into the ${colour} race car`,
          run: getIn(colour),
        })
    else if (isStanding) {
      const spot = {
        group: 'race',
        name: 'Car race',
        x: own.x,
        z: own.z,
        y: 1.95,
        reach: 2.9,
      }
      const isFree = phase === 'free' || phase === 'over'
      const again = phase === 'over' ? ' again' : ''
      if (isFree && partner?.online)
        spots.push({
          ...spot,
          id: 'race-partner',
          label: `Race ${partner.name}${again}`,
          run: start(false),
        })
      if (isFree || phase === 'waiting')
        spots.push({
          ...spot,
          id: 'race-clock',
          label: `Race the clock${partner?.online ? '' : again}`,
          run: start(true),
        })
      const isStuck =
        phase === 'racing' && now > state.startsAt! + CAN_STOP_AFTER_MS
      if (isStuck)
        spots.push({
          ...spot,
          id: 'race-back',
          label: 'Back on the road',
          run: () => {
            Object.assign(own, backOnRoad(run.mine), { speed: 0, steer: 0 })
          },
        })
      if (isFree || phase === 'waiting' || phase === 'done' || isStuck)
        spots.push({
          ...spot,
          id: 'race-out',
          label: isStuck ? 'Give up' : 'Get out',
          run: getOut,
        })
    }
  }

  const bestMs = state.scores[me._id]?.bestMs
  const isInvited =
    !mine && theirs !== null && isWaiting(state, partner?.id) && partner
  const goThere = () =>
    game.go('town', { ...ARRIVAL, z: ARRIVAL.z + (outfit ? 0.6 : -0.6) })
  const free = COLOURS.find((colour) => colour !== mine)!
  const them = carOfRacer('partner')
  const isFirst =
    !them || isAheadOf({ ...run.mine, at: own }, { ...run.theirs, at: them })
  const theirRound = partner && state.rounds[partner.id]
  const isAgainst = theirRound && !theirRound.gaveUp

  return {
    spots,
    alone: mine !== null,
    blocks: { town: BLOCKS },
    scenes: {
      town: (
        <Race
          mine={mine}
          others={others}
          lot={inLot()}
          lap={lapNow}
          startsAt={
            state.endedAt === undefined ? (state.startsAt ?? null) : null
          }
        />
      ),
    },
    pins: mine
      ? []
      : [
          {
            id: 'racing',
            name: 'Car race',
            Icon: FlagIcon,
            ...(isInvited
              ? { detail: `${isInvited.name} is waiting`, strong: true }
              : bestMs !== undefined && {
                  detail: `Your best is ${formatLap(bestMs)}`,
                }),
            x: ARRIVAL.x,
            z: ARRIVAL.z,
            y: 5,
            run: goThere,
          },
        ],
    icon: isInvited
      ? {
          label: `Race ${isInvited.name}`,
          detail: `Get into the ${COLOURS.find((colour) => colour !== theirs)} car`,
          Icon: FlagIcon,
          urgent: true,
          run: goThere,
        }
      : null,
    meter:
      mine && phase === 'racing'
        ? {
            label: 'Your time in the race',
            Icon: FlagIcon,
            time: `${Math.floor((now - state.startsAt!) / 1000)} s`,
            price: isAgainst ? (isFirst ? '1st' : '2nd') : '',
          }
        : null,
    inHand: mine
      ? {
          name: `The ${mine} race car`,
          hint: isTouch()
            ? 'Follow the yellow arrows. Push the stick up to drive and pull it down to brake.'
            : 'Follow the yellow arrows. W drives, S brakes, A and D steer.',
          Icon: FlagIcon,
        }
      : null,
    notice:
      told?.text ??
      (mine
        ? news(
            state,
            me._id,
            partner
              ? { id: partner.id, name: partner.name, colour: theirs }
              : null,
            free,
            now,
            satDownAt,
          )
        : null),
  }
}
