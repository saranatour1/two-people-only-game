import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { useEffect, useState } from 'react'
import type { ComponentProps } from 'react'
import { api } from '../../../convex/_generated/api'
import type { ShiftId } from '../../../convex/lib/catalog'
import { SHIFTS } from '../../../convex/lib/catalog'
import type { House, Me } from '../types'
import type { Run } from '../use-action'
import { useNow } from '../use-now'
import { TownDrawing } from './town-drawing'
import { Button } from '~/components/ui/button'
import { formatClock, formatMoney } from '~/lib/format'

/** Where things are on the 1600 by 900 drawing. */
const HOME = { x: 1080, y: 560 }
const JOBS: Record<ShiftId, { x: number; y: number }> = {
  flyers: { x: 640, y: 672 },
  cafe: { x: 745, y: 430 },
  night: { x: 240, y: 520 },
}
const WALK_MS = 1_500
const jobAt = (shift: { name: string }) => {
  const job = SHIFTS.find((one) => one.name === shift.name)
  return job ? JOBS[job.id] : HOME
}

export function TownMap({
  me,
  house,
  run,
  onHome,
}: {
  me: Me
  house: House
  run: Run
  onHome: () => void
}) {
  const startShift = useMutation(api.house.startShift)
  const quitShift = useMutation(api.house.quitShift)
  const [goingTo, setGoingTo] = useState<ShiftId | null>(null)
  const { shift } = me
  const partner = house.players.find((player) => player._id !== me._id)

  useEffect(() => {
    if (!goingTo) return
    const timer = setTimeout(async () => {
      await run(() => startShift({ shiftId: goingTo }))
      setGoingTo(null)
    }, WALK_MS)
    return () => clearTimeout(timer)
  }, [goingTo, run, startShift])

  const here = shift ? jobAt(shift) : goingTo ? JOBS[goingTo] : HOME

  return (
    <div className="absolute inset-0 z-10 grid place-items-center overflow-hidden bg-[#dde3b8] text-[#33291f]">
      <div className="relative aspect-video w-[min(100vw,177.78dvh)]">
        <TownDrawing />
        <Spot {...HOME} name="Home" autoFocus={!shift} onClick={onHome} />
        {SHIFTS.map((job) => (
          <Spot
            key={job.id}
            {...JOBS[job.id]}
            name={job.name}
            detail={`${job.blurb} · ${formatMoney(job.pay)}`}
            onClick={() => !shift && setGoingTo(job.id)}
          />
        ))}
        {partner?.shift && (
          <Token
            {...jobAt(partner.shift)}
            name={partner.name}
            second
            shift={26}
          />
        )}
        <Token
          {...here}
          name={
            house.players.find((player) => player._id === me._id)?.name ?? 'You'
          }
        />
      </div>
      {shift && (
        <Shift
          pay={shift.pay}
          endsAt={shift.endsAt}
          duration={
            SHIFTS.find((job) => job.name === shift.name)?.durationMs ?? 1
          }
          onQuit={() => void run(() => quitShift())}
        />
      )}
    </div>
  )
}

const place = (x: number, y: number) => ({
  left: `${x / 16}%`,
  top: `${y / 9}%`,
})

function Spot({
  x,
  y,
  name,
  detail,
  ...button
}: {
  x: number
  y: number
  name: string
  detail?: string
} & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      style={place(x, y)}
      className="absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border-2 border-[#33291f] bg-[#fff6e0] px-3 py-1.5 text-center leading-tight shadow-md after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-8 after:border-transparent after:border-t-[#33291f] hover:bg-[#f9dc9a] focus-visible:bg-[#f9dc9a] focus-visible:outline-3 focus-visible:outline-[#33291f]"
      {...button}
    >
      <span className="block text-sm font-semibold whitespace-nowrap">
        {name}
      </span>
      {detail && (
        <span className="block text-xs whitespace-nowrap">{detail}</span>
      )}
    </button>
  )
}

/** A player, walking between the places. */
function Token({
  x,
  y,
  name,
  second = false,
  shift = 0,
}: {
  x: number
  y: number
  name: string
  second?: boolean
  shift?: number
}) {
  return (
    <span
      role="img"
      aria-label={name}
      style={{
        ...place(x + shift, y + 44),
        transitionDuration: `${WALK_MS}ms`,
      }}
      className={cn(
        'absolute z-20 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-3 border-white font-semibold text-white shadow-md transition-[left,top] ease-in-out motion-reduce:transition-none',
        second ? 'bg-[#a34f28]' : 'bg-primary',
      )}
    >
      {name.slice(0, 1).toUpperCase()}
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
      className="absolute bottom-5 z-20 flex items-center gap-5 rounded-2xl bg-card px-5 py-3 text-card-foreground shadow-xl"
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
