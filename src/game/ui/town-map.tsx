import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useEffect, useRef, useState } from 'react'
import type { ComponentProps, ComponentType } from 'react'
import { api } from '../../../convex/_generated/api'
import type { ShiftId } from '../../../convex/lib/catalog'
import { SHIFTS } from '../../../convex/lib/catalog'
import { durationOf, jobNamed } from '../../../convex/lib/offices'
import { usePin } from '../outdoors/pins'
import type { Pin } from '../outdoors/pins'
import { HOME, JOBS, LANDMARKS, SIGHTS } from '../outdoors/places'
import { usePay } from '../features/family/use-pay'
import type { MapPin } from '../features/feature'
import { BasketIcon } from '../features/store/icons'
import type { House, Me } from '../types'
import { beside } from '../world/levels'
import type { Run } from '../use-action'
import { useNow } from '../use-now'
import { standAt, walker } from '../world/walker'
import { ArrowIcon, MapIcon, PersonIcon } from './icons'
import { Key } from './key'
import { Button } from '~/components/ui/button'
import { formatClock, formatMoney } from '~/lib/format'

const WALK_MS = 1_500
const jobAt = (shift: { name: string }) => {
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

/** Says why you cannot go anywhere, the way the server does. */
const atWork = async () => {
  throw new ConvexError('You are at work. Go when your shift is over.')
}

/** Names and buttons over the town, seen from above. */
export function TownMap({
  me,
  house,
  open,
  partnerSpot,
  outfit,
  pins,
  run,
  onOpen,
  onHome,
}: {
  me: Me
  house: House
  open: boolean
  /** Where the partner walks, if they are out too. */
  partnerSpot: { x: number; z: number } | null
  outfit: 0 | 1
  /** More places, from the features. */
  pins: ReadonlyArray<MapPin>
  run: Run
  onOpen: (open: boolean) => void
  onHome: () => void
}) {
  const startShift = useMutation(api.house.startShift)
  const quitShift = useMutation(api.house.quitShift)
  const payOf = usePay(house)
  const [goingTo, setGoingTo] = useState<ShiftId | null>(null)
  const { shift } = me
  const partner = house.players.find((player) => player._id !== me._id)

  useEffect(() => {
    if (!goingTo) return
    const from = { x: walker.x, z: walker.z }
    const to = JOBS[goingTo]
    const began = performance.now()
    let frame = 0
    const walk = async () => {
      const share = calm()
        ? 1
        : Math.min(1, (performance.now() - began) / WALK_MS)
      const eased = share * share * (3 - 2 * share)
      token.current = {
        x: from.x + (to.x - from.x) * eased,
        z: from.z + (to.z - from.z) * eased,
      }
      if (share < 1) {
        frame = requestAnimationFrame(() => void walk())
        return
      }
      if (await run(() => startShift({ shiftId: goingTo })))
        standAt({ x: to.x, z: to.z, turn: 0 })
      token.current = null
      setGoingTo(null)
    }
    void walk()
    return () => cancelAnimationFrame(frame)
  }, [goingTo, run, startShift])

  const token = useRef<{ x: number; z: number } | null>(null)
  const work = shift ? jobAt(shift) : null
  const you = () => {
    const { x, z } = token.current ?? work ?? walker
    return [x, 1, z] as const
  }
  const partnerAt = partner?.shift ? jobAt(partner.shift) : partnerSpot

  if (!open)
    return (
      <button
        type="button"
        onClick={() => onOpen(true)}
        className="absolute bottom-5 left-4 z-20 flex h-11 items-center gap-2.5 rounded-xl bg-card pr-2.5 pl-3.5 font-semibold text-card-foreground shadow-md hover:bg-muted focus-visible:outline-3 focus-visible:outline-accent"
      >
        <MapIcon className="size-5" />
        Map
        <Key>M</Key>
      </button>
    )

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {LANDMARKS.map(({ name, x, z }) => (
        <Label key={name} at={[x, 14, z]}>
          {name}
        </Label>
      ))}
      {SIGHTS.map(({ id, name, x, y, z, stand }) => (
        <Place
          key={id}
          id={id}
          at={[x, y, z]}
          name={name}
          Icon={id === 'market' ? BasketIcon : undefined}
          stays
          onClick={() => {
            if (shift) return void run(atWork)
            standAt(beside(stand, outfit))
            onOpen(false)
          }}
        />
      ))}
      {!shift &&
        pins.map(({ id, name, detail, x, y = 10, z, stays, strong, run }) => (
          <Place
            key={id}
            id={`pin-${id}`}
            at={[x, y, z]}
            name={name}
            detail={detail}
            stays={stays}
            strong={strong}
            onClick={
              run ??
              (() => {
                standAt(beside({ x, z, turn: 0 }, outfit))
                onOpen(false)
              })
            }
          />
        ))}
      {SHIFTS.map((job) => (
        <Place
          key={job.id}
          id={job.id}
          at={[JOBS[job.id].x, JOBS[job.id].y, JOBS[job.id].z]}
          name={job.name}
          detail={formatMoney(payOf(job.pay))}
          title={job.blurb}
          onClick={() => !shift && setGoingTo(job.id)}
        />
      ))}
      <Place
        id="home"
        at={[HOME.x + 3, 15, HOME.z]}
        name="Home"
        strong
        autoFocus={!shift}
        onClick={onHome}
      />
      {partner && partnerAt && (
        <Token
          name={partner.name}
          second
          at={() => [partnerAt.x + (partner.shift ? 4 : 0), 1, partnerAt.z]}
        />
      )}
      <Token
        name={house.players.find(({ _id }) => _id === me._id)?.name ?? 'You'}
        at={you}
      />
      <p className="absolute right-2 bottom-1 rounded bg-card/80 px-1.5 py-0.5 text-xs text-card-foreground">
        © OpenStreetMap contributors, Overture Maps, Copernicus Sentinel data
        2026
      </p>
      {shift ? (
        <Shift
          pay={shift.pay}
          endsAt={shift.endsAt}
          duration={lengthOf(shift)}
          onQuit={() => void run(() => quitShift())}
        />
      ) : (
        <button
          type="button"
          onClick={() => onOpen(false)}
          className="pointer-events-auto absolute bottom-5 left-4 z-20 flex h-11 items-center gap-2.5 rounded-xl bg-card pr-2.5 pl-3.5 font-semibold text-card-foreground shadow-md hover:bg-muted focus-visible:outline-3 focus-visible:outline-accent"
        >
          <PersonIcon className="size-5" />
          Street
          <Key>M</Key>
        </button>
      )}
    </div>
  )
}

type Point = readonly [number, number, number]

/** Follows its place, which may be a person, without being made again. */
function usePlacePin(id: string, at: Point, stays = false) {
  const latest = useRef(at)
  latest.current = at
  const point = useRef(() => latest.current).current
  return usePin(id, point, stays)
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

function Place({
  id,
  at,
  name,
  detail,
  Icon,
  strong = false,
  stays = false,
  ...button
}: {
  /** Tells it apart from every other place on the map. */
  id: string
  at: Point
  name: string
  detail?: string
  Icon?: ComponentType<{ className?: string }>
  strong?: boolean
  /** Waits at the edge of the map while it is outside, with an arrow to it. */
  stays?: boolean
} & ComponentProps<'button'>) {
  return (
    <div
      ref={usePlacePin(`place-${id}`, at, stays)}
      className={cn(
        'group invisible absolute top-0 left-0 z-10 focus-within:z-20 hover:z-20',
        strong && 'z-[12]',
      )}
    >
      <button
        type="button"
        className={cn(
          'pointer-events-auto absolute bottom-2 left-0 flex h-9 -translate-x-1/2 items-center gap-2 rounded-xl px-3 text-sm font-semibold whitespace-nowrap shadow-lg after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-7 after:border-transparent group-data-away:after:hidden group-data-[away=left]:-translate-x-16 group-data-[away=right]:right-0 group-data-[away=right]:left-auto group-data-[away=right]:translate-x-16 focus-visible:outline-3 focus-visible:outline-accent',
          strong
            ? 'bg-primary text-primary-foreground after:border-t-primary hover:brightness-110'
            : 'bg-card text-card-foreground after:border-t-card hover:bg-muted hover:after:border-t-muted',
        )}
        {...button}
      >
        {stays && (
          <ArrowIcon className="hidden size-4 rotate-(--toward) group-data-away:block group-data-[away=right]:order-last" />
        )}
        {Icon && <Icon className="size-4.5 text-[#cc1820]" />}
        {name}
        {detail && <span className="font-normal tabular-nums">{detail}</span>}
      </button>
    </div>
  )
}

/** A player on the map. */
function Token({
  at,
  name,
  second = false,
}: {
  at: Pin['at']
  name: string
  second?: boolean
}) {
  const latest = useRef(at)
  latest.current = at
  const now = useRef(() => latest.current()).current
  return (
    <span
      ref={usePin(second ? 'partner' : 'you', now)}
      role="img"
      aria-label={name}
      className="invisible absolute top-0 left-0 z-[15]"
    >
      <span
        className={cn(
          'grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-3 border-white font-semibold text-white shadow-md',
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
      className="pointer-events-auto absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-5 rounded-2xl bg-card px-5 py-3 text-card-foreground shadow-xl"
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
