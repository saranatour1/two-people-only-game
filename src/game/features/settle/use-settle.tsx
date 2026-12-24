import { useMutation } from 'convex/react'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { needsWashing } from '../../../../convex/lib/kitchen'
import { defaultLook } from '../../../../convex/lib/look'
import {
  JOBS,
  HOW_IT_WAS_LOST,
  choicesFor,
  dutyText,
  canBeSettled,
  isTurnOf,
} from '../../../../convex/lib/settle'
import type { Debt, Way } from '../../../../convex/lib/settle'
import { wholePile } from '../../../../convex/lib/trash'
import { DiceIcon } from '../../ui/icons'
import { FetchingSheet } from '../../ui/paws'
import type { Spot } from '../../world/spot'
import { makeMove, mover, strike, walker } from '../../world/walker'
import { handsFree } from '../feature'
import type { Additions, FeatureGame, FeatureIcon } from '../feature'
import { JOB_ICONS } from './icons'
import { hint, question } from './words'
import { capital } from '~/lib/format'
import { useHome } from '../../use-home'

const Show = lazy(() => import('./show'))
const RoundCard = lazy(() => import('./card'))
const Starter = lazy(() => import('./starter'))

/** The last round this browser has shown. */
const LAST_ROUND_SHOWN_KEY = 'settled'
const NOTICE_MS = 4_000
/** People this close look at each other while they do it, in metres. */
const PLAYERS_FACE_WITHIN_M = 4

export function useSettle(game: FeatureGame | null): Additions | null {
  const at = game ? { householdId: game.house._id } : 'skip'
  const state = useHome('settle', at)
  const kitchen = useHome('kitchen', at)
  const trash = useHome('trash', at)
  const start = useMutation(api.settle.start)
  const pick = useMutation(api.settle.pick)
  const callOff = useMutation(api.settle.callOff)
  const [seen, setSeen] = useState(() =>
    localStorage.getItem(LAST_ROUND_SHOWN_KEY),
  )
  const [note, setNote] = useState<string | null>(null)
  /** You want to see a round that waits for somebody who is away. */
  const [looking, setLooking] = useState(false)

  const round = state?.round ?? null
  const last = state?.last ?? null
  useEffect(() => setLooking(false), [round?.id])

  // A round that went away without an end was called off, or the job is done.
  const before = useRef<string | null>(null)
  const ownDoing = useRef(false)
  const roundId = round?.id ?? null
  const lastId = last?.id
  useEffect(() => {
    if (!state) return
    const gone = before.current
    before.current = roundId
    if (gone && gone !== roundId && gone !== lastId && !ownDoing.current)
      setNote('Nobody has to play for it any more')
    ownDoing.current = false
  }, [state === undefined, roundId, lastId])
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [note])

  // Whoever closes the game halfway does not stand there with a fist.
  useEffect(
    () => () => {
      if (mover.doing?.id === 'shoot') strike(null)
    },
    [lastId],
  )

  if (!game || !state || !game.partner) return null
  const { me, house, partner, place, run } = game
  const { owes } = state
  const { petName } = house
  const look = me.look ?? defaultLook(game.outfit)
  const you = { id: me._id, name: 'You', look }

  // Whoever was away sees how it ended when they come back, as long as it
  // still matters.
  const isNews =
    last !== null &&
    last.id !== seen &&
    (last.loser
      ? owes.some(({ job, at }) => job === last.job && at === last.at)
      : round?.again === true)
  const news = isNews ? last : null

  const jobs = JOBS.filter(
    (job) =>
      !owes.some((debt) => debt.job === job) &&
      canBeSettled(job, {
        hasPet: game.petAt?.at === 'flat' || game.petAt?.at === 'lap',
        cooked: Boolean(kitchen?.meal || kitchen?.pan?.hotAt),
        dirty: needsWashing(kitchen ?? undefined),
        trash: wholePile(trash).pile.length,
      }),
  )
  const free = game.doing.state === 'free'
  const here =
    partner.online &&
    partner.doing.state === 'free' &&
    partner.spot?.place === place
      ? partner.spot
      : null

  // Bodies

  const poses = free && !game.seat && handsFree(game.carrying)
  const count = (way: Way) => {
    if (!poses) return
    if (
      here &&
      Math.hypot(here.x - walker.x, here.z - walker.z) < PLAYERS_FACE_WITHIN_M
    )
      walker.turn = Math.atan2(here.x - walker.x, here.z - walker.z)
    if (way === 'hands') game.pose('shoot')
  }
  const react = (loser: string | undefined) => {
    if (mover.doing?.id === 'shoot') strike(null)
    if (poses && loser) makeMove(loser === me._id ? 'no' : 'cheer')
  }

  const sheet = news ? (
    <Suspense>
      <Show
        key={news.id}
        result={news}
        house={house}
        you={you}
        partner={partner}
        onCount={() => count(news.way)}
        onShown={() => react(news.loser)}
        onDone={() => {
          localStorage.setItem(LAST_ROUND_SHOWN_KEY, news.id)
          setSeen(news.id)
        }}
      />
    </Suspense>
  ) : game.isOpen ? (
    <Suspense fallback={<FetchingSheet />}>
      <Starter
        jobs={jobs}
        house={house}
        look={look}
        onStart={(job, way) => {
          game.close()
          void run(() => start({ job, way }))
        }}
        onClose={game.close}
      />
    </Suspense>
  ) : null

  // The round that goes on

  const yourTurn = round !== null && isTurnOf(round, me._id)
  const choices = yourTurn ? choicesFor(round, me._id) : []
  const mine = round?.by === me._id
  const waits = partner.online
    ? `Waiting for ${partner.name}`
    : `${partner.name} is away, so it waits`
  const call =
    round && !news && (yourTurn || partner.online || looking) ? (
      <Suspense>
        <RoundCard
          key={round.id}
          title={
            round.again
              ? `Again! ${question(round.job, petName)}`
              : question(round.job, petName)
          }
          text={yourTurn ? hint(round.way, mine, partner.name) : waits}
          way={round.way}
          choices={choices}
          house={house}
          look={look}
          onPick={(choice) =>
            void run(() => pick({ roundId: round.id, pick: choice }))
          }
          onCallOff={() => {
            ownDoing.current = true
            void run(() => callOff({ roundId: round.id }))
          }}
        />
      </Suspense>
    ) : null

  // The list of things to do

  const hasLost = (debt: Debt, isYou: boolean): FeatureIcon => ({
    label: isYou
      ? capital(dutyText(debt.job, petName))
      : `${partner.name} has to ${dutyText(debt.job, petName)}`,
    detail: `${isYou ? 'You' : partner.name} ${HOW_IT_WAS_LOST[debt.way]}.`,
    Icon: JOB_ICONS[debt.job],
    leads: isYou,
  })
  const yours = owes.find(({ who }) => who === me._id)
  const theirs = owes.find(({ who }) => who === partner.id)
  const icon: FeatureIcon | null = news
    ? null
    : yours
      ? hasLost(yours, true)
      : round && !call
        ? {
            label: question(round.job, petName),
            detail: waits,
            Icon: DiceIcon,
            run: () => setLooking(true),
          }
        : theirs
          ? hasLost(theirs, false)
          : null

  const spots: Array<Spot> = []
  if (here && free && !game.seat && !round && jobs.length > 0)
    spots.push({
      id: 'settle',
      group: 'partner',
      name: partner.name,
      x: here.x,
      z: here.z,
      y: 2.05,
      reach: 1.1,
      label: 'Settle a chore',
      run: game.open,
    })

  return {
    spots,
    sheet,
    call,
    icon,
    notice: note,
    apps: [
      {
        id: 'settle',
        label: 'Chores',
        Icon: DiceIcon,
        on: 'phone',
        group: 'together',
        run: round ? () => setLooking(true) : game.open,
      },
    ],
  }
}
