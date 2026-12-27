import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '~/lib/api'
import { timeAtHome } from '../clock'
import { SHIFTS } from '../../../convex/lib/catalog'
import type { ShiftId } from '../../../convex/lib/catalog'
import { jobStarts, opensAgain } from '../../../convex/lib/hours'
import type { Look } from '../../../convex/lib/look'
import { usePay } from '../features/family/use-pay'
import type { Icon, MapPin, Partner } from '../features/feature'
import { BasketIcon } from '../features/store/icons'
import { inPark } from '../features/heidepark/layout'
import { useMark } from '../map/marks'
import type { MapPoint, Mark } from '../map/marks'
import { DRAWABLE, Picture } from '../map/picture'
import { along } from '../map/streets'
import type { Point } from '../map/streets'
import { useWays } from '../map/use-ways'
import { PARK, TOWN } from '../map/view'
import { FRONT_DOOR, JOBS, SIGHTS, jobAt } from '../outdoors/places'
import type { Stand } from '../outdoors/places'
import type { Run } from '../use-action'
import type { House, Me } from '../types'
import type { Player } from '../use-players'
import type { Spot } from '../steps'
import { useNow } from '../use-now'
import { beside } from '../world/levels'
import type { Place } from '../world/levels'
import { useRide, walker } from '../world/walker'
import { AtWork } from './at-work'
import { Face } from './face'
import { card, whereIs } from './hud'
import {
  ArrowIcon,
  ChevronIcon,
  DiceIcon,
  HomeIcon,
  PinIcon,
  TrainIcon,
  WorkIcon,
} from './icons'
import { formatMinutes, formatMoney } from '~/lib/format'

const WALK_MS = 1_500
const STREET_LOOK: MapPoint = [-20, 0, -8]
const PARK_LOOK: MapPoint = [PARK.middle.x, 0, PARK.middle.z]
const NEAREST_M = 2
const BEHIND_M = 1.2
const FIRST_SHOWN = 3
const BESIDE_M = 12
const HOME_DOORS = new Set<Place>(['flat', 'visit', 'stairs', 'jail'])
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const SIGHT_ICONS: Record<(typeof SIGHTS)[number]['id'], Icon> = {
  museum: DiceIcon,
  station: TrainIcon,
  market: BasketIcon,
}

const COLORS: Record<string, string> = {
  Now: 'bg-foreground text-background',
  'Go to': 'bg-leaf text-white',
  Work: 'bg-sea text-white',
  Offices: 'bg-plum text-white',
}

type Goal = {
  id: string
  name: string
  detail?: string
  Icon: Icon
  color?: string
  at: MapPoint
  stand: Point
  strong?: boolean
  stays?: boolean
  go: () => void
}
type Listed = Pick<Player, 'id' | 'name' | 'look' | 'second'> & {
  says: string | null
  go: (() => void) | null
}
type Someone = Listed & {
  at: Point | null
  now: () => Point
  isGoing: boolean
}
type Aim = {
  onPointerEnter: () => void
  onPointerLeave: () => void
  onFocus: () => void
  onBlur: () => void
}

export function TownMap({
  me,
  house,
  from,
  partnerStatus,
  partnerSpot,
  partnerDoor,
  players,
  playerNow,
  doors,
  outfit,
  pins,
  run,
  go,
  onHome,
  waiting,
}: {
  me: Me
  house: House
  from: { x: number; z: number } | null
  partnerStatus: Partner | null
  partnerSpot: { x: number; z: number } | null
  partnerDoor: { x: number; z: number } | null
  players: ReadonlyArray<Player> | undefined
  playerNow: (id: string) => Spot | null
  doors: Record<Place, { x: number; z: number } | null>
  outfit: 0 | 1
  pins: ReadonlyArray<MapPin>
  run: Run
  go: (at: Stand) => void
  onHome: () => void
  waiting: ReactNode
}) {
  const startShift = useMutation(api.house.startShift)
  const quitShift = useMutation(api.house.quitShift)
  const payOf = usePay(house)
  const now = useNow()
  const [goingTo, setGoingTo] = useState<ShiftId | null>(null)
  const { shift } = me
  const partner = house.players.find((player) => player._id !== me._id)
  const isRiding = useRide() !== null
  const here = from ?? walker
  const wayTo = useWays(
    Math.round(here.x / NEAREST_M) * NEAREST_M,
    Math.round(here.z / NEAREST_M) * NEAREST_M,
  )
  const latestWay = useRef(wayTo)
  latestWay.current = wayTo
  const [aim, setAim] = useState<string | null>(null)
  const [walked, setWalked] = useState<ReadonlyArray<Point> | null>(null)
  const start = useRef(from)
  start.current = from

  useEffect(() => {
    if (!goingTo) return
    const { x, z } = start.current ?? walker
    const to = JOBS[goingTo]
    const line = latestWay.current([to.x, to.z]) ?? [
      [x, z],
      [to.x, to.z],
    ]
    setWalked(line)
    const began = performance.now()
    let frame = 0
    const walk = async () => {
      const share = calm()
        ? 1
        : Math.min(1, (performance.now() - began) / WALK_MS)
      const eased = share * share * (3 - 2 * share)
      const [nowX, nowZ] = along(line, eased)
      token.current = { x: nowX, z: nowZ }
      if (share < 1) {
        frame = requestAnimationFrame(() => void walk())
        return
      }
      await run(() => startShift({ shiftId: goingTo }))
      token.current = null
      setGoingTo(null)
      setWalked(null)
    }
    void walk()
    return () => cancelAnimationFrame(frame)
  }, [goingTo, run, startShift])

  const token = useRef<{ x: number; z: number } | null>(null)
  const you = () => {
    const { x, z } = token.current ?? from ?? walker
    return [x, 1, z] as const
  }
  const partnerInside = partner?.shift ? jobAt(partner.shift) : partnerDoor
  const partnerAt = partnerInside
    ? { x: partnerInside.x + BESIDE_M, z: partnerInside.z }
    : partnerSpot

  const isInPark = !from && inPark(walker)
  const goBehind = ({ x, z, turn }: { x: number; z: number; turn: number }) =>
    go({
      x: x - Math.sin(turn) * BEHIND_M,
      z: z - Math.cos(turn) * BEHIND_M,
      turn,
    })
  const someone = (player: Player): Someone => {
    const { id, name, look, second, job, doing, isUp, place, step } = player
    const isFree = isUp && doing.state === 'free'
    const spot = isFree && place === 'town' && step ? step.spot : null
    const isTheirPark = spot !== null && inPark(spot)
    const door = isFree && place && !HOME_DOORS.has(place) ? doors[place] : null
    const still = job ? jobAt({ name: job }) : (spot ?? door)
    const at: Point | null = still && [still.x, still.z]
    return {
      ...{ id, name, look, second, at },
      says: isTheirPark
        ? 'In Heide Park'
        : whereIs({ doing, online: true, place, spot: null }, null, now),
      now: () => {
        const live = spot && playerNow(id)
        return live ? [live.x, live.z] : (at ?? [0, 0])
      },
      isGoing: Boolean(spot && (step?.going?.x || step?.going?.z)),
      go:
        spot && isTheirPark === isInPark
          ? () => goBehind(playerNow(id) ?? spot)
          : null,
    }
  }
  const partnerListed = (): Listed | null => {
    if (!partner || !partnerStatus?.online) return null
    const { id, name, look, doing, place, spot, now: live } = partnerStatus
    const inTown = doing.state === 'free' && spot?.place === 'town' && spot
    const isTheirPark = inTown && inPark(inTown)
    return {
      ...{ id, name, look, second: house.players[0]?._id !== partner._id },
      says: isTheirPark
        ? 'In Heide Park'
        : whereIs({ doing, online: true, place, spot: null }, null, now),
      go:
        inTown && isTheirPark === isInPark
          ? () => goBehind(live() ?? inTown)
          : null,
    }
  }
  const others = (players ?? [])
    .map(someone)
    .sort(
      (one, two) =>
        Number(two.go !== null) - Number(one.go !== null) ||
        Number(two.at !== null) - Number(one.at !== null) ||
        one.name.localeCompare(two.name),
    )

  const partnerRow = partnerListed()
  const listed = partnerRow ? [partnerRow, ...others] : others

  const added = pins.map(
    ({
      id,
      name,
      detail,
      opens,
      Icon = PinIcon,
      x,
      y = 10,
      z,
      strong,
      stays,
      run,
    }) => ({
      id: `pin-${id}`,
      name,
      detail: opens ?? detail,
      Icon,
      at: [x, y, z] as const,
      stand: [x, z] as const,
      strong,
      stays,
      go: run ?? (() => go(beside({ x, z, turn: 0 }, outfit))),
    }),
  )
  const isOffice = (goal: Goal) =>
    pins.some(({ id, office }) => office && goal.id === `pin-${id}`)
  const groups: Array<readonly [name: string, goals: ReadonlyArray<Goal>]> = [
    ['Now', added.filter(({ strong }) => strong)],
    [
      'Go to',
      [
        {
          id: 'home',
          name: 'Home',
          Icon: HomeIcon,
          at: [FRONT_DOOR.x + 3, 15, FRONT_DOOR.z],
          stand: [FRONT_DOOR.x, FRONT_DOOR.z],
          go: onHome,
        },
        ...SIGHTS.map(({ id, name, x, y, z, stand }) => ({
          id,
          name,
          detail:
            id === 'station'
              ? undefined
              : (opensAgain(id, timeAtHome(now)) ?? undefined),
          Icon: SIGHT_ICONS[id],
          at: [x, y, z] as const,
          stand: [stand.x, stand.z] as const,
          stays: id === 'market',
          go: () => go(beside(stand, outfit)),
        })),
        ...added.filter((goal) => !goal.strong && !isOffice(goal)),
      ],
    ],
    [
      'Work',
      SHIFTS.map(({ id, name, durationMs, pay }) => ({
        id,
        name,
        detail:
          jobStarts(id, timeAtHome(now)) ??
          `${formatMinutes(durationMs)}, ${formatMoney(payOf(pay))}`,
        Icon: WorkIcon,
        at: [JOBS[id].x, JOBS[id].y, JOBS[id].z],
        stand: [JOBS[id].x, JOBS[id].z],
        go: () =>
          jobStarts(id, timeAtHome(now))
            ? void run(() => startShift({ shiftId: id }))
            : setGoingTo(id),
      })),
    ],
    ['Offices', added.filter((goal) => !goal.strong && isOffice(goal))],
  ]
  const shown = groups
    .filter(([, goals]) => goals.length > 0)
    .map(
      ([name, goals]) =>
        [
          name,
          goals.map((goal) => ({ ...goal, color: COLORS[name] })),
        ] as const,
    )

  const aimed = shown.flatMap(([, goals]) => goals).find(({ id }) => id === aim)
  const way = walked ?? (aimed && !shift ? wayTo(aimed.stand) : null)
  const aimAt = (id: string): Aim => {
    const leave = () => setAim((now) => (now === id ? null : now))
    return {
      onPointerEnter: () => setAim(id),
      onPointerLeave: leave,
      onFocus: () => setAim(id),
      onBlur: leave,
    }
  }
  const area = isInPark ? PARK : TOWN

  return (
    <div className="under-notches pointer-events-none z-10 overflow-hidden">
      <Picture
        key={area.name}
        area={area}
        middle={isInPark ? PARK_LOOK : STREET_LOOK}
        you={you}
        way={way}
        hasList={!shift}
        isMoving={
          goingTo !== null || isRiding || others.some(({ isGoing }) => isGoing)
        }
        waiting={waiting}
      >
        {shown
          .flatMap(([, goals]) => goals)
          .map((goal) => (
            <Tag
              key={goal.id}
              {...goal}
              aim={aimAt(goal.id)}
              stays={goal.stays && !shift}
              away={Boolean(shift)}
            />
          ))}
        {others.map(
          (one) =>
            one.at && (
              <PlayerToken key={one.id} {...one} away={Boolean(shift)} />
            ),
        )}
        {partner && partnerAt && (
          <Token
            name={partner.name}
            look={partner.look}
            second={house.players[0]?._id !== partner._id}
            partner
            at={() => [partnerAt.x, 1, partnerAt.z]}
          />
        )}
        <Token
          name={house.players.find(({ _id }) => _id === me._id)?.name ?? 'You'}
          look={house.players.find(({ _id }) => _id === me._id)?.look ?? null}
          second={house.players[0]?._id !== me._id}
          at={you}
        />
      </Picture>
      {!shift && (
        <nav
          aria-label="Places"
          data-over-map
          className={cn(
            card,

            'pointer-events-auto absolute top-32 bottom-6 left-4 flex max-h-max w-82.5 max-w-[calc(100vw-2rem)] flex-col gap-5 overflow-x-hidden overflow-y-auto overscroll-contain p-2.5 max-sm:top-auto max-sm:bottom-29 max-sm:h-[38dvh] upright:right-4 upright:bottom-13 upright:w-auto upright:max-w-none sideways:top-17 sideways:bottom-3 sideways:left-[calc(1rem+env(safe-area-inset-left))] [@media(max-height:64rem)]:gap-4',
          )}
        >
          {players && <Players list={listed} />}
          {shown.map(([name, goals], group) => (
            <section key={name} aria-label={name}>
              <ul className="grid gap-1.5 [@media(max-height:64rem)]:gap-0.5">
                {goals.map((goal, index) => (
                  <li key={goal.id}>
                    <Row
                      {...goal}
                      aim={aimAt(goal.id)}
                      first={group + index === 0}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
      )}
      <p
        className={cn(
          'absolute bottom-2.5 rounded bg-card/80 px-1.5 py-0.5 text-xs text-card-foreground max-sm:right-52 max-sm:left-4 upright:right-4',
          shift ? 'left-4' : 'left-90',
        )}
      >
        © OpenStreetMap contributors, Overture Maps, Copernicus Sentinel data
        2026
      </p>
      {shift && (
        <AtWork
          shift={shift}
          run={run}
          onQuit={() => void run(() => quitShift())}
        />
      )}
    </div>
  )
}

function Players({ list }: { list: ReadonlyArray<Listed> }) {
  const [showsAll, setShowsAll] = useState(false)
  const shown = showsAll ? list : list.slice(0, FIRST_SHOWN)
  return (
    <section aria-labelledby="players">
      <h2 id="players" className="px-1.5 pb-1 text-sm font-bold">
        Players online
      </h2>
      {list.length === 0 && (
        <p className="px-1.5 text-sm text-muted-foreground">
          Nobody else is playing right now.
        </p>
      )}
      <ul className="grid gap-0.5">
        {shown.map((one) => (
          <li key={one.id}>
            <PlayerRow {...one} />
          </li>
        ))}
      </ul>
      {list.length > FIRST_SHOWN && (
        <button
          type="button"
          aria-expanded={showsAll}
          onClick={() => setShowsAll(!showsAll)}
          className={cn(
            row,
            'justify-between text-sm font-semibold hover:bg-muted',
          )}
        >
          {showsAll ? 'Show less' : 'Show more'}
          <ChevronIcon className={cn('size-5', showsAll && 'rotate-180')} />
        </button>
      )}
    </section>
  )
}

function PlayerRow({ name, look, second, says, go }: Listed) {
  const inside = (
    <>
      <Portrait look={look} second={second} className="size-7" />
      <span className="min-w-0 truncate font-bold">{name}</span>
      {says && (
        <span className="ml-auto shrink-0 text-sm text-muted-foreground tabular-nums">
          {says}
        </span>
      )}
      {go && (
        <ChevronIcon className="-ml-1 size-4 shrink-0 -rotate-90 text-muted-foreground" />
      )}
    </>
  )
  return go ? (
    <button
      type="button"
      title={`Go to ${name}`}
      onClick={go}
      className={cn(row, 'hover:bg-muted')}
    >
      {inside}
    </button>
  ) : (
    <div className={row}>{inside}</div>
  )
}

const Portrait = ({
  look,
  second,
  className,
}: Pick<Listed, 'look' | 'second'> & { className: string }) => (
  <span
    className={cn(
      'block shrink-0 overflow-hidden rounded-full',
      second ? 'bg-second' : 'bg-primary',
      className,
    )}
  >
    <Face look={look} className="size-full translate-y-0.5" />
  </span>
)

function PlayerToken({
  id,
  name,
  look,
  second,
  now,
  go,
  away,
}: Someone & { away: boolean }) {
  const latest = useRef(now)
  latest.current = now
  const at = useRef((): MapPoint => {
    const [x, z] = latest.current()
    return [x, 1, z]
  }).current
  return (
    <span
      ref={useMark(`player-${id}`, at, 'token')}
      {...DRAWABLE}
      className="absolute top-0 left-0 z-[4] block p-2"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={away ? undefined : (go ?? undefined)}
        className={cn(
          'grid justify-items-center',
          (away || !go) && 'pointer-events-none',
        )}
      >
        <Portrait look={look} second={second} className="size-9 shadow-md" />
        <span className="-mt-1 max-w-28 truncate rounded-full bg-card px-2 text-xs leading-5 font-bold text-card-foreground">
          {name}
        </span>
      </button>
    </span>
  )
}

const row =
  'flex h-10 w-full items-center gap-2.5 rounded-xl px-1.5 text-left text-[0.9375rem] [@media(max-height:64rem)]:h-8 touch:h-11! focus-visible:outline-3 focus-visible:-outline-offset-2 focus-visible:outline-ring'

function Row({
  name,
  detail,
  Icon,
  color,
  strong,
  go,
  first,
  aim,
}: Goal & { first: boolean; aim: Aim }) {
  return (
    <button
      type="button"
      autoFocus={first}
      onClick={go}
      {...aim}
      className={cn(
        row,
        strong
          ? 'bg-accent text-accent-foreground hover:brightness-105'
          : 'hover:bg-muted',
      )}
    >
      <Badge Icon={Icon} color={color} />
      <span className="shrink-0 font-bold">{name}</span>
      {detail && (
        <span
          className={cn(
            'ml-auto truncate text-sm tabular-nums',
            !strong && 'text-muted-foreground',
          )}
        >
          {detail}
        </span>
      )}
    </button>
  )
}

const Badge = ({ Icon, color }: Pick<Goal, 'Icon' | 'color'>) => (
  <span
    className={cn('grid size-6 shrink-0 place-items-center rounded-md', color)}
  >
    <Icon className="size-4.5" />
  </span>
)

function usePlaceMark(
  id: string,
  at: MapPoint,
  kind: Mark['kind'],
  stays?: boolean,
) {
  const latest = useRef(at)
  latest.current = at
  const point = useRef(() => latest.current).current
  return useMark(id, point, kind, stays)
}

function Tag({
  id,
  at,
  name,
  Icon,
  color,
  strong,
  stays,
  go,
  away,
  aim,
}: Goal & { away: boolean; aim: Aim }) {
  return (
    <span
      ref={usePlaceMark(`place-${id}`, at, 'tag', stays)}
      {...DRAWABLE}
      className="group absolute top-0 left-0 block p-2"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={away ? undefined : go}
        {...aim}
        className={cn(
          'press flex h-9 items-center gap-2 rounded-xl px-1.5 text-sm font-bold whitespace-nowrap group-data-left:flex-row-reverse',
          away && 'pointer-events-none',
          strong && !away
            ? 'bg-accent text-accent-foreground'
            : 'bg-card text-card-foreground',
        )}
      >
        {stays && (
          <ArrowIcon className="hidden size-4 rotate-(--toward) group-data-away:block" />
        )}
        <Badge Icon={Icon} color={color} />
        <span className="px-0.5">{name}</span>
      </button>
    </span>
  )
}

function Token({
  at,
  name,
  look,
  second,
  partner = false,
}: {
  at: Mark['at']
  name: string
  look: Look | null
  second: boolean
  partner?: boolean
}) {
  const latest = useRef(at)
  latest.current = at
  const now = useRef(() => latest.current()).current
  return (
    <span
      ref={useMark(partner ? 'partner' : 'you', now, 'token', partner)}
      {...DRAWABLE}
      role="img"
      aria-label={name}
      className="absolute top-0 left-0 z-[5] block p-2"
    >
      <span
        className={cn(
          'block size-12 overflow-hidden rounded-full shadow-md',
          second ? 'bg-second' : 'bg-primary',
        )}
      >
        {look && <Face look={look} className="size-full translate-y-0.5" />}
      </span>
    </span>
  )
}
