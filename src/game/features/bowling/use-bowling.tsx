import { useMutation } from 'convex/react'
import { lazy, useMemo, useState } from 'react'
import { api } from '~/lib/api'
import { formatMoney } from '~/lib/format'
import { timeAtHome } from '../../clock'
import * as rules from '../../../../convex/lib/bowling'
import { closedNow, opensAgain } from '../../../../convex/lib/hours'
import { useTouch } from '../../touch'
import { PinsIcon } from '../../ui/icons'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import { beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import {
  board,
  mover,
  standAt,
  strike,
  useRide,
  walker,
} from '../../world/walker'
import type { Additions, FeatureGame } from '../feature'
import { begin, press, stepAside } from './aim'
import { BALL_ITEM } from './items'
import { aimingNow, setAiming, useAiming } from './own'
import { Panel } from './panel'
import {
  BENCH,
  COUNTER,
  DOOR,
  ENTRANCE,
  LEVEL,
  LINE,
  OUTSIDE,
  standFor,
} from './places'
import { outcomeOf, resultOf } from './says'

const Room = lazy(() => import('./room'))
const Town = lazy(() => import('./town'))

const MIDDLE = (rules.PLACES - 1) / 2
const THROW_MS = 700
const OUTCOME_MS = 3_500
const RESULT_MS = 14_000
const SCORE_STAYS_MS = 45_000

export function useBowling(game: FeatureGame | null): Additions | null {
  const state = useHome(
    'bowling',
    game ? { householdId: game.house._id } : 'skip',
  )
  const start = useMutation(api.bowling.start)
  const bowl = useMutation(api.bowling.bowl)
  const now = useNow()
  const touch = useTouch()
  const aiming = useAiming()
  const isAiming = useRide()?.move === 'bowl-aim' && aiming !== null
  const [seen, setSeen] = useState(0)
  const current = state?.game
  const last = current?.last
  const thrown = useMemo(
    () =>
      last && { says: outcomeOf(last), endsAt: last.at + rules.rollsMs(last) },
    [last],
  )

  if (!game || !state) return null
  const { me, partner, place, outfit, run, go } = game
  const isFree = game.doing.state === 'free'
  const closed = closedNow('bowling', timeAtHome(now))

  const pins = [
    {
      id: 'bowling',
      name: rules.ALLEY_NAME,
      detail: 'Bowling',
      opens: opensAgain('bowling', timeAtHome(now)),
      Icon: PinsIcon,
      x: OUTSIDE.x,
      z: OUTSIDE.z,
      y: 8,
      run: () => go('town', beside(OUTSIDE, outfit)),
    },
  ]
  if (place === 'town')
    return {
      pins,
      scenes: { town: <Town /> },
      spots: isFree
        ? [
            {
              id: 'bowling-in',
              x: ENTRANCE.x,
              z: ENTRANCE.z,
              y: 1.9,
              reach: 3,
              label: closed
                ? `${rules.ALLEY_NAME}. ${closed}`
                : `Go into ${rules.ALLEY_NAME}`,
              off: closed !== null,
              run: () => {
                const { start: door } = LEVEL
                go('bowling', { ...door, x: door.x + outfit * 0.9 })
              },
            },
          ]
        : [],
    }
  if (place !== 'bowling') return { pins }

  const nameOf = (userId: string) =>
    userId === me._id ? 'You' : (partner?.name ?? 'Somebody')
  const isRolling =
    last !== undefined && seen !== last.at && now < thrown!.endsAt + 1_000
  const isOver = current !== undefined && rules.isOver(current)
  const sinceLast = thrown ? now - thrown.endsAt : Infinity
  const isYourTurn =
    current !== undefined &&
    !isOver &&
    !isRolling &&
    current.players[current.turn].userId === me._id

  const stepBack = () => {
    setAiming(null)
    game.carry(null)
    standAt(walker)
  }
  const move = (by: number) => () => {
    const before = aimingNow()
    if (!before) return
    const next = stepAside(before, by)
    setAiming(next)
    Object.assign(walker, standFor(next.place))
  }
  const act = () => {
    const before = aimingNow()
    if (!before) return
    const next = press(before, performance.now())
    if (!('power' in next)) return setAiming(next)
    stepBack()
    strike('throw')
    setTimeout(() => mover.doing?.id === 'throw' && strike(null), THROW_MS)
    void run(() => bowl(next))
  }
  const aim = () => {
    const at = last && nameOf(current!.players[last.player].userId) === 'You'
    const from = at ? last.place : MIDDLE
    standAt(standFor(from))
    game.carry(BALL_ITEM)
    setAiming(begin(from, performance.now()))
    board({
      move: 'bowl-aim',
      go: () => {},
      keys: {
        KeyA: move(-1),
        ArrowLeft: move(-1),
        KeyD: move(1),
        ArrowRight: move(1),
        KeyW: () => {},
        ArrowUp: () => {},
        KeyS: () => {},
        ArrowDown: () => {},
        KeyE: act,
        Space: act,
        KeyQ: stepBack,
      },
    })
  }

  const plays =
    partner?.online &&
    partner.spot?.place === 'bowling' &&
    partner.doing.state === 'free'
      ? partner
      : null
  const isRunning =
    current !== undefined &&
    !isOver &&
    current.players.length === (plays ? 2 : 1) &&
    current.players.some(({ userId }) => userId === me._id)

  const spots: Array<Spot> = []
  if (!isAiming) {
    spots.push({
      id: 'bowling-out',
      x: DOOR.x + 0.4,
      z: DOOR.z,
      y: 2.1,
      label: 'Leave',
      run: () => go('town', beside(OUTSIDE, outfit)),
    })
    if (isFree && !isRunning && !isRolling)
      spots.push({
        id: 'bowling-start',
        x: COUNTER.x + COUNTER.width / 2,
        z: COUNTER.z,
        y: 1.6,
        reach: 1.7,
        label:
          closed ??
          (plays
            ? `Bowl with ${plays.name}, ${formatMoney(rules.PRICE * 2)}`
            : `Bowl alone, ${formatMoney(rules.PRICE)}`),
        off: closed !== null,
        run: () => void run(() => start()),
      })
    if (!game.seat)
      spots.push({
        id: 'bowling-sit',
        x: BENCH.x,
        z: BENCH.z - 0.3,
        y: 1.1,
        label: 'Sit down',
        run: () => game.sit('bowling-bench'),
      })
    if (isFree && isYourTurn && !game.seat && !game.carrying)
      spots.push({
        id: 'bowling-bowl',
        ...LINE,
        y: 1.5,
        reach: 1.9,
        first: true,
        label: 'Take a ball',
        run: aim,
      })
  }

  const turnOf = current && nameOf(current.players[current.turn].userId)
  const notice = () => {
    if (!current || isAiming) return null
    if (isRolling) return null
    if (isOver)
      return sinceLast < RESULT_MS
        ? resultOf(current, state.records, nameOf)
        : null
    if (thrown && sinceLast < OUTCOME_MS) return thrown.says
    if (!touch) return null
    return isYourTurn
      ? 'Your turn. The balls are at the lane.'
      : `${turnOf}’s turn.`
  }

  const isShown =
    current !== undefined && (!isOver || sinceLast < SCORE_STAYS_MS)
  return {
    pins,
    spots,
    alone: isAiming,
    scenes: {
      bowling: (
        <Room
          last={last}
          standing={current?.standing ?? rules.ALL_PINS}
          onSettled={setSeen}
        />
      ),
    },
    notice: notice(),
    panel:
      isAiming || (isShown && !touch) ? (
        <Panel
          players={(current?.players ?? []).map(
            ({ userId, pins: all }, index) => ({
              name: nameOf(userId),
              pins: isRolling && last.player === index ? all.slice(0, -1) : all,
              isUp: !isOver && !isRolling && current!.turn === index,
            }),
          )}
          aiming={isAiming ? aiming : null}
          onMove={move}
          onAct={act}
          onStop={stepBack}
        />
      ) : undefined,
  }
}
