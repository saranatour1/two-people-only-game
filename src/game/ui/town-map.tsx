import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../convex/_generated/api'
import type { ShiftId } from '../../../convex/lib/catalog'
import { opensAgain, workplaceOf } from '../../../convex/lib/hours'
import type { Look } from '../../../convex/lib/look'
import { OPEN_SHIFTS, isParked } from '../../../convex/lib/parked'
import { usePay } from '../features/family/use-pay'
import type { Icon, MapPin } from '../features/feature'
import { BasketIcon } from '../features/store/icons'
import { usePin } from '../outdoors/pins'
import type { Pin } from '../outdoors/pins'
import { HOME, JOBS, LANDMARKS, SIGHTS, jobAt } from '../outdoors/places'
import type { Stand } from '../outdoors/places'
import type { Run } from '../use-action'
import type { House, Me } from '../types'
import { useNow } from '../use-now'
import { beside } from '../world/levels'
import { walker } from '../world/walker'
import { AtWork } from './at-work'
import { Face } from './face'
import { card } from './hud'
import {
  ArrowIcon,
  DiceIcon,
  HomeIcon,
  PinIcon,
  TrainIcon,
  WorkIcon,
} from './icons'
import { formatMinutes, formatMoney } from '~/lib/format'

const WALK_MS = 1_500
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const SIGHT_ICONS: Record<(typeof SIGHTS)[number]['id'], Icon> = {
  museum: DiceIcon,
  station: TrainIcon,
  market: BasketIcon,
}

const COLORS: Record<string, string> = {
  Now: 'bg-white text-foreground',
  'Go to': 'bg-leaf text-white',
  Work: 'bg-sea text-white',
  Offices: 'bg-plum text-white',
}

/** Somewhere to go, both in the list and on the picture. */
type Goal = {
  id: string
  name: string
  detail?: string
  Icon: Icon
  /** Behind the icon. Each group has its own. */
  color?: string
  at: Point
  strong?: boolean
  /** Waits at the edge of the picture while it is outside. */
  stays?: boolean
  go: () => void
}

/** The list of every place in town, and their names on the picture of it. */
export function TownMap({
  me,
  house,
  from,
  partnerSpot,
  outfit,
  pins,
  run,
  go,
  onHome,
}: {
  me: Me
  house: House
  /** Where you are, unless you walk in the street. */
  from: { x: number; z: number } | null
  /** Where the partner walks, if they are out. */
  partnerSpot: { x: number; z: number } | null
  outfit: 0 | 1
  /** More places, from the features. */
  pins: ReadonlyArray<MapPin>
  run: Run
  /** Puts you down in the street, and closes the map. */
  go: (at: Stand) => void
  onHome: () => void
}) {
  const startShift = useMutation(api.house.startShift)
  const quitShift = useMutation(api.house.quitShift)
  const payOf = usePay(house)
  const now = useNow()
  const opensAt = (id: ShiftId) => {
    const place = workplaceOf(id)
    return place && opensAgain(place, now)
  }
  const [goingTo, setGoingTo] = useState<ShiftId | null>(null)
  const { shift } = me
  const partner = house.players.find((player) => player._id !== me._id)
  const start = useRef(from)
  start.current = from

  useEffect(() => {
    if (!goingTo) return
    const { x, z } = start.current ?? walker
    const to = JOBS[goingTo]
    const began = performance.now()
    let frame = 0
    const walk = async () => {
      const share = calm()
        ? 1
        : Math.min(1, (performance.now() - began) / WALK_MS)
      const eased = share * share * (3 - 2 * share)
      token.current = { x: x + (to.x - x) * eased, z: z + (to.z - z) * eased }
      if (share < 1) {
        frame = requestAnimationFrame(() => void walk())
        return
      }
      // The shift itself takes you there.
      await run(() => startShift({ shiftId: goingTo }))
      token.current = null
      setGoingTo(null)
    }
    void walk()
    return () => cancelAnimationFrame(frame)
  }, [goingTo, run, startShift])

  const token = useRef<{ x: number; z: number } | null>(null)
  const you = () => {
    const { x, z } = token.current ?? from ?? walker
    return [x, 1, z] as const
  }
  const partnerAt = partner?.shift ? jobAt(partner.shift) : partnerSpot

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
          at: [HOME.x + 3, 15, HOME.z],
          go: onHome,
        },
        ...SIGHTS.filter(({ id }) => !isParked(id)).map(
          ({ id, name, x, y, z, stand }) => ({
            id,
            name,
            detail:
              id === 'market' ? (opensAgain(id, now) ?? undefined) : undefined,
            Icon: SIGHT_ICONS[id],
            at: [x, y, z] as const,
            // The one place that you keep going back to.
            stays: id === 'market',
            go: () => go(beside(stand, outfit)),
          }),
        ),
        ...added.filter((goal) => !goal.strong && !isOffice(goal)),
      ],
    ],
    [
      'Work',
      OPEN_SHIFTS.map(({ id, name, durationMs, pay }) => ({
        id,
        name,
        detail:
          opensAt(id) ??
          `${formatMinutes(durationMs)}, ${formatMoney(payOf(pay))}`,
        Icon: WorkIcon,
        at: [JOBS[id].x, JOBS[id].y, JOBS[id].z],
        go: () =>
          opensAt(id)
            ? // The server says why, and nobody walks there for nothing.
              void run(() => startShift({ shiftId: id }))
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

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {LANDMARKS.filter(
        // Once you can go there, it has a sign to press.
        ({ name }) => !pins.some((pin) => pin.name === name),
      ).map(({ name, x, z }) => (
        <Label key={name} at={[x, 14, z]}>
          {name}
        </Label>
      ))}
      {/* The most important first: later ones make room for them. */}
      {shown
        .flatMap(([, goals]) => goals)
        .map((goal) => (
          <Tag
            key={goal.id}
            {...goal}
            stays={goal.stays && !shift}
            away={Boolean(shift)}
          />
        ))}
      {partner && partnerAt && (
        <Token
          name={partner.name}
          look={partner.look}
          second={house.players[0]?._id !== partner._id}
          partner
          at={() => [partnerAt.x + (partner.shift ? 4 : 0), 1, partnerAt.z]}
        />
      )}
      <Token
        name={house.players.find(({ _id }) => _id === me._id)?.name ?? 'You'}
        look={house.players.find(({ _id }) => _id === me._id)?.look ?? null}
        second={house.players[0]?._id !== me._id}
        at={you}
      />
      {/* At work there is nowhere to go. */}
      {!shift && (
        <nav
          aria-label="Places"
          data-over-map
          className={cn(
            card,

            'pointer-events-auto absolute top-32 bottom-6 left-4 flex max-h-max w-82.5 max-w-[calc(100vw-2rem)] flex-col gap-5 overflow-y-auto overscroll-contain p-2.5 max-sm:top-auto max-sm:bottom-29 max-sm:h-[38dvh] [@media(max-height:64rem)]:gap-4',
          )}
        >
          {shown.map(([name, goals], group) => (
            <section key={name} aria-label={name}>
              <ul className="grid gap-1.5 [@media(max-height:64rem)]:gap-0.5">
                {goals.map((goal, index) => (
                  <li key={goal.id}>
                    <Row {...goal} first={group + index === 0} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
      )}
      <p
        className={cn(
          'absolute bottom-2.5 rounded bg-card/80 px-1.5 py-0.5 text-xs text-card-foreground max-sm:right-52 max-sm:left-4',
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

function Row({
  name,
  detail,
  Icon,
  color,
  strong,
  go,
  first,
}: Goal & { first: boolean }) {
  return (
    <button
      type="button"
      autoFocus={first}
      onClick={go}
      className={cn(
        'flex h-10 w-full items-center gap-2.5 rounded-xl px-1.5 text-left text-[0.9375rem] [@media(max-height:64rem)]:h-8 focus-visible:outline-3 focus-visible:-outline-offset-2 focus-visible:outline-ring',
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

/** The icon of a place, in the color of its group. */
const Badge = ({ Icon, color }: Pick<Goal, 'Icon' | 'color'>) => (
  <span
    className={cn(
      'grid size-6 shrink-0 place-items-center rounded-md shadow-sm',
      color,
    )}
  >
    <Icon className="size-4.5" />
  </span>
)

type Point = readonly [number, number, number]

/** Follows its place, which may be a person, without being made again. */
function usePlacePin(
  id: string,
  at: Point,
  kind?: Pin['kind'],
  stays?: boolean,
) {
  const latest = useRef(at)
  latest.current = at
  const point = useRef(() => latest.current).current
  return usePin(id, point, kind, stays)
}

function Label({ at, children }: { at: Point; children: string }) {
  return (
    <span
      ref={usePlacePin(`label-${children}`, at)}
      className="invisible absolute top-0 left-0"
    >
      <span className="block -translate-x-1/2 -translate-y-1/2 text-sm font-semibold whitespace-nowrap text-white [text-shadow:0_0_3px_#10201a,0_1px_5px_#10201a]">
        {children}
      </span>
    </span>
  )
}

/**
 * A name on the picture. Its icon is on the place itself, or an arrow points
 * there from the edge.
 */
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
}: Goal & { away: boolean }) {
  return (
    <button
      ref={usePlacePin(`place-${id}`, at, 'tag', stays)}
      type="button"
      // The list says the same, in order.
      tabIndex={-1}
      aria-hidden="true"
      onClick={away ? undefined : go}
      className={cn(
        'group press invisible absolute top-0 left-0 flex h-9 items-center gap-2 rounded-xl px-1.5 text-sm font-bold whitespace-nowrap data-left:flex-row-reverse',
        away ? 'pointer-events-none' : 'pointer-events-auto',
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
  )
}

/** A player on the map. */
function Token({
  at,
  name,
  look,
  second,
  partner = false,
}: {
  at: Pin['at']
  name: string
  look: Look | null
  /** Moved in second, which decides the color. */
  second: boolean
  partner?: boolean
}) {
  const latest = useRef(at)
  latest.current = at
  const now = useRef(() => latest.current()).current
  return (
    <span
      ref={usePin(partner ? 'partner' : 'you', now, 'token')}
      role="img"
      aria-label={name}
      className="invisible absolute top-0 left-0 z-[5]"
    >
      <span
        className={cn(
          'block size-12 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full shadow-lg',
          second ? 'bg-second' : 'bg-primary',
        )}
      >
        {look && <Face look={look} className="size-full translate-y-0.5" />}
      </span>
    </span>
  )
}
