import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../convex/_generated/api'
import type { ShiftId } from '../../../convex/lib/catalog'
import { SHIFTS } from '../../../convex/lib/catalog'
import { durationOf, jobNamed } from '../../../convex/lib/offices'
import { usePay } from '../features/family/use-pay'
import type { Icon, MapPin } from '../features/feature'
import { BasketIcon } from '../features/store/icons'
import { usePin } from '../outdoors/pins'
import type { Pin } from '../outdoors/pins'
import { HOME, JOBS, LANDMARKS, SIGHTS } from '../outdoors/places'
import type { Stand } from '../outdoors/places'
import type { Run } from '../use-action'
import type { House, Me } from '../types'
import { useNow } from '../use-now'
import { beside } from '../world/levels'
import { standAt, walker } from '../world/walker'
import { card } from './hud'
import {
  ArrowIcon,
  DiceIcon,
  HomeIcon,
  PinIcon,
  TrainIcon,
  WorkIcon,
} from './icons'
import { Button } from '~/components/ui/button'
import { formatClock, formatMinutes, formatMoney } from '~/lib/format'

const WALK_MS = 1_500
/** Where a shift is done. */
export const jobAt = (shift: { name: string }) => {
  const job = SHIFTS.find((one) => one.name === shift.name)
  return job ? JOBS[job.id] : HOME
}
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** How long a shift takes, also one from the Agentur für Arbeit. */
const lengthOf = (shift: { name: string }) => {
  const job = jobNamed(shift.name)
  return job
    ? durationOf(job)
    : (SHIFTS.find((one) => one.name === shift.name)?.durationMs ?? 1)
}

const SIGHT_ICONS: Record<(typeof SIGHTS)[number]['id'], Icon> = {
  museum: DiceIcon,
  station: TrainIcon,
  market: BasketIcon,
}

/** Somewhere to go, both in the list and on the picture. */
type Goal = {
  id: string
  name: string
  detail?: string
  Icon: Icon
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
      // From indoors, the shift itself takes you there.
      if ((await run(() => startShift({ shiftId: goingTo }))) && !start.current)
        standAt({ x: to.x, z: to.z, turn: 0 })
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
      detail,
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
          detail: 'Your flat',
          Icon: HomeIcon,
          at: [HOME.x + 3, 15, HOME.z],
          go: onHome,
        },
        ...SIGHTS.map(({ id, name, detail, x, y, z, stand }) => ({
          id,
          name,
          detail,
          Icon: SIGHT_ICONS[id],
          at: [x, y, z] as const,
          stays: true,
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
        detail: `${formatMinutes(durationMs)}, ${formatMoney(payOf(pay))}`,
        Icon: WorkIcon,
        at: [JOBS[id].x, JOBS[id].y, JOBS[id].z],
        go: () => setGoingTo(id),
      })),
    ],
    ['Offices', added.filter((goal) => !goal.strong && isOffice(goal))],
  ]
  const shown = groups.filter(([, goals]) => goals.length > 0)

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {LANDMARKS.map(({ name, x, z }) => (
        <Label key={name} at={[x, 14, z]}>
          {name}
        </Label>
      ))}
      {/* The most important first: later ones make room for them. */}
      {shown
        .flatMap(([, goals]) => goals)
        .map((goal) => (
          <Tag key={goal.id} {...goal} away={Boolean(shift)} />
        ))}
      {partner && partnerAt && (
        <Token
          name={partner.name}
          second={house.players[0]?._id !== partner._id}
          partner
          at={() => [partnerAt.x + (partner.shift ? 4 : 0), 1, partnerAt.z]}
        />
      )}
      <Token
        name={house.players.find(({ _id }) => _id === me._id)?.name ?? 'You'}
        second={house.players[0]?._id !== me._id}
        at={you}
      />
      <nav
        aria-label="Places"
        data-over-map
        className={cn(
          card,
          'pointer-events-auto absolute top-18.5 bottom-4 left-4 flex w-82.5 flex-col gap-3 overflow-y-auto overscroll-contain px-2 py-3.5 [@media(max-height:64rem)]:gap-1 [@media(max-height:64rem)]:py-1.5',
        )}
      >
        {shown.map(([name, goals], group) => (
          <section key={name} aria-label={name}>
            <h2 className="px-2.5 pb-1 text-[0.8125rem] leading-tight font-semibold text-muted-foreground [@media(max-height:64rem)]:pb-0.5">
              {name}
            </h2>
            <ul>
              {goals.map((goal, index) => (
                <li key={goal.id}>
                  <Row
                    {...goal}
                    first={group + index === 0}
                    away={Boolean(shift)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <p className="absolute bottom-2.5 left-90 rounded bg-card/80 px-1.5 py-0.5 text-xs text-card-foreground">
        © OpenStreetMap contributors, Overture Maps, Copernicus Sentinel data
        2026
      </p>
      {shift && (
        <Shift
          pay={shift.pay}
          endsAt={shift.endsAt}
          duration={lengthOf(shift)}
          onQuit={() => void run(() => quitShift())}
        />
      )}
    </div>
  )
}

/** At work there is nowhere to go, so the list only tells you what there is. */
function Row({
  name,
  detail,
  Icon,
  strong,
  go,
  first,
  away,
}: Goal & { first: boolean; away: boolean }) {
  const inside = (
    <>
      <Icon
        className={cn(
          'size-4.75 shrink-0',
          !(strong && !away) && 'text-primary',
        )}
      />
      <span className="shrink-0 font-semibold">{name}</span>
      {detail && (
        <span
          className={cn(
            'ml-auto truncate text-sm tabular-nums',
            !(strong && !away) && 'text-muted-foreground',
          )}
        >
          {detail}
        </span>
      )}
    </>
  )
  const look =
    'flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.9375rem] [@media(max-height:64rem)]:h-7'
  if (away) return <p className={look}>{inside}</p>
  return (
    <button
      type="button"
      autoFocus={first}
      onClick={go}
      className={cn(
        look,
        'focus-visible:outline-3 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        strong
          ? 'bg-primary text-primary-foreground hover:brightness-110 focus-visible:outline-accent'
          : 'hover:bg-muted',
      )}
    >
      {inside}
    </button>
  )
}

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
        'group invisible absolute top-0 left-0 flex h-9 items-center gap-2 rounded-xl px-2.5 text-sm font-semibold whitespace-nowrap shadow-lg data-left:flex-row-reverse',
        away ? 'pointer-events-none' : 'pointer-events-auto',
        strong && !away
          ? 'bg-primary text-primary-foreground hover:brightness-110'
          : 'bg-card text-card-foreground hover:bg-muted',
      )}
    >
      {stays && (
        <ArrowIcon className="hidden size-4 rotate-(--toward) group-data-away:block" />
      )}
      <Icon className="size-4.5" />
      {name}
    </button>
  )
}

/** A player on the map. */
function Token({
  at,
  name,
  second,
  partner = false,
}: {
  at: Pin['at']
  name: string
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
          'grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-3 border-white font-semibold text-white shadow-md',
          second ? 'bg-[#a34f28]' : 'bg-primary',
        )}
      >
        {name.slice(0, 1).toUpperCase()}
      </span>
    </span>
  )
}

function Shift({
  pay,
  endsAt,
  duration,
  onQuit,
}: {
  pay: number
  endsAt: number
  duration: number
  onQuit: () => void
}) {
  const now = useNow()
  const done = Math.min(1, Math.max(0, 1 - (endsAt - now) / duration))
  return (
    <section
      aria-label="At work"
      data-over-map
      className={cn(
        card,
        // In the middle of what the list leaves free.
        'pointer-events-auto absolute bottom-10 left-[calc(50%+10rem)] flex -translate-x-1/2 items-center gap-5 px-5 py-3',
      )}
    >
      <p className="text-2xl font-semibold tabular-nums">{formatMoney(pay)}</p>
      <div className="grid gap-1.5">
        <p className="text-sm">Done at {formatClock(endsAt)}</p>
        <div className="h-2 w-44 overflow-hidden rounded-full bg-border">
          <div
            className="h-full origin-left bg-primary"
            style={{ transform: `scaleX(${done})` }}
          />
        </div>
      </div>
      <Button variant="outline" className="h-10" onClick={onQuit}>
        Leave unpaid
      </Button>
    </section>
  )
}
