import { cn } from 'cn'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import {
  bucketHolds,
  gramsOf,
  kindOf,
  newsOf,
  payFor,
  priceOf,
} from '../../../../convex/lib/fishing'
import type { Fishing, TackleId } from '../../../../convex/lib/fishing'
import { PUB } from '../../../../convex/lib/drinks'
import { BarButton } from '../../ui/bar-button'
import { card } from '../../ui/hud'
import { Key } from '../../ui/key'
import { LANDED_WITHIN_M, lying, paceOf } from './line'
import { hold, letGo, newsNow, own, pause, watch } from './own'
import { CatchPicture } from './picture'
import { formatMoney } from '~/lib/format'
import { MISSED, formatLong, formatWeight, hintFor, verdictOn } from './words'

const bar =
  'absolute bottom-5 left-1/2 z-20 w-[min(27rem,calc(100vw-2rem))] -translate-x-1/2 max-md:bottom-28 touch:bottom-3 sideways:right-3 sideways:left-auto sideways:max-h-[calc(100%-1.5rem)] sideways:w-[min(26rem,50%)] sideways:translate-x-0 sideways:overflow-y-auto'

const isElsewhere = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest(
    'input, textarea, select, dialog, [contenteditable], button, a',
  ) !== null

function useKey(code: string, down: () => void, up?: () => void) {
  const latest = useRef({ down, up })
  latest.current = { down, up }
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.code !== code || event.repeat || isElsewhere(event.target))
        return
      if (event.ctrlKey || event.altKey || event.metaKey) return
      event.preventDefault()
      latest.current.down()
    }
    const release = (event: KeyboardEvent) => {
      if (event.code === code) latest.current.up?.()
    }
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', release)
    return () => {
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', release)
    }
  }, [code])
}

export function Panel({
  petName,
  book,
  bucket,
  tackle,
  hasRoomForBox,
  warning,
  task,
  outside,
  onDone,
  onStop,
}: {
  petName: string
  book: Fishing['book']
  bucket: number
  tackle: ReadonlyArray<TackleId>
  hasRoomForBox: boolean
  warning: string | null
  task: string | null
  outside: string
  onDone: (keep: boolean) => void
  onStop: () => void
}) {
  useKey('KeyE', onStop)
  useSyncExternalStore(watch, newsNow)
  const { phase, miss, caught } = own.line
  if (phase.is === 'landed' && caught)
    return (
      <Landed
        {...{ petName, book, bucket, tackle, hasRoomForBox, caught, onDone }}
      />
    )
  return (
    <Reel
      says={miss ? MISSED[miss] : hintFor(phase, paceOf(own.line))}
      {...{ warning, task, outside }}
      onStop={onStop}
    />
  )
}

function Reel({
  says,
  warning,
  task,
  outside,
  onStop,
}: Pick<
  Parameters<typeof Panel>[0],
  'warning' | 'task' | 'outside' | 'onStop'
> & {
  says: string
}) {
  const { phase } = own.line
  const fill = useRef<HTMLDivElement>(null)
  const away = useRef<HTMLParagraphElement>(null)
  useKey('Space', hold, letGo)
  useEffect(() => {
    window.addEventListener('blur', pause)
    return () => {
      window.removeEventListener('blur', pause)
      pause()
    }
  }, [])
  useEffect(() => {
    let frame = 0
    const draw = () => {
      frame = requestAnimationFrame(draw)
      const { phase: now } = own.line
      const share =
        now.is === 'swing' ? now.power : now.is === 'fight' ? now.strain : 0
      if (fill.current) {
        fill.current.style.transform = `scaleX(${share})`
        fill.current.style.background =
          now.is !== 'fight' || share < 0.55
            ? 'var(--leaf)'
            : share < 0.78
              ? 'var(--accent)'
              : 'var(--destructive)'
      }
      if (away.current)
        away.current.textContent =
          now.is === 'fight'
            ? `${Math.max(0, now.far - LANDED_WITHIN_M).toFixed(0)} m`
            : now.is === 'wait' || now.is === 'bite'
              ? `${lying(own.line).far.toFixed(0)} m`
              : ''
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [])
  const isNow = phase.is === 'bite'
  const runs = phase.is === 'fight' && phase.runs
  const isLying = ['fly', 'wait', 'bite'].includes(phase.is)
  const label = isLying ? 'Strike' : phase.is === 'fight' ? 'Reel in' : 'Cast'
  return (
    <section
      data-over-map
      aria-label="Fishing"
      className={cn(card, bar, 'grid gap-2.5 px-4 py-3.5')}
    >
      {warning && (
        <p
          role="alert"
          className="-mx-1 rounded-lg bg-destructive px-3 py-2 text-base font-bold text-white"
        >
          {warning}
        </p>
      )}
      <div className="flex items-start justify-between gap-3.5">
        <p
          role="status"
          className={cn(
            'text-base leading-snug font-semibold',
            (isNow || runs) && 'text-destructive',
          )}
        >
          {says}
        </p>
        <button
          type="button"
          onClick={onStop}
          className="flex shrink-0 items-center gap-2 rounded-lg text-sm font-semibold hover:underline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ring"
        >
          <Key className="max-sm:hidden">E</Key>
          Stop
        </button>
      </div>
      <div className="flex items-center gap-3.5">
        <div className="grid flex-1 gap-1">
          <div className="flex justify-between text-sm font-semibold">
            <p>{isLying ? 'Float' : phase.is === 'fight' ? 'Line' : 'Swing'}</p>
            <p ref={away} className="tabular-nums" />
          </div>
          <div
            aria-hidden="true"
            className={cn(
              'h-3.5 overflow-hidden rounded-full bg-secondary pressed',
              isLying && 'invisible',
            )}
          >
            <div
              ref={fill}
              style={{ transform: 'scaleX(0)' }}
              className="size-full origin-left"
            />
          </div>
        </div>
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault()
            event.currentTarget.setPointerCapture(event.pointerId)
            hold()
          }}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          onContextMenu={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.repeat || !['Space', 'Enter'].includes(event.code)) return
            event.preventDefault()
            hold()
          }}
          onKeyUp={(event) => {
            if (event.code === 'Enter') letGo()
          }}
          className={cn(
            'flex h-14 shrink-0 touch-none items-center gap-2.5 rounded-xl press px-5 text-lg font-black select-none focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring',
            isNow
              ? 'bg-destructive text-white'
              : isLying
                ? 'bg-white'
                : 'bg-accent',
          )}
        >
          <Key className="max-sm:hidden">Space</Key>
          {label}
        </button>
      </div>
      {phase.is === 'ready' && !warning && (
        <>
          <p className="text-sm">{outside}</p>
          {task && <p className="text-sm font-semibold">{task}</p>}
        </>
      )}
    </section>
  )
}

const IGNORES_KEYS_FOR_MS = 700

function Landed({
  petName,
  book,
  bucket,
  tackle,
  hasRoomForBox,
  caught,
  onDone,
}: Omit<
  Parameters<typeof Panel>[0],
  'onStop' | 'warning' | 'task' | 'outside'
> & {
  caught: NonNullable<typeof own.line.caught>
}) {
  const since = useRef(performance.now())
  const { kind, cm } = caught
  const { name, german, junk, old, says } = kindOf(kind)
  const pays = payFor(kind, tackle)
  const news = useRef(newsOf(book, caught)).current
  const verdict = book?.[kind]?.pet
  const isBox = kind === 'box' && hasRoomForBox
  const canKeep = junk ? isBox : !old && bucket < bucketHolds(tackle)
  const done = (keep: boolean) => {
    if (performance.now() - since.current > IGNORES_KEYS_FOR_MS) onDone(keep)
  }
  useKey('Space', () => done(canKeep))
  useKey('KeyQ', () => done(false))
  return (
    <section
      data-over-map
      aria-label="Your catch"
      className={cn(
        card,
        bar,
        'grid animate-in gap-3 px-4 py-3.5 duration-300 zoom-in-90 motion-reduce:animate-none',
      )}
    >
      <div className="flex items-center gap-4">
        <CatchPicture
          id={kind}
          className="w-32 shrink-0 rounded-xl bg-white p-1.5 max-sm:w-24 sideways:w-24"
        />
        <div className="grid min-w-0 gap-0.5">
          {news && !junk && (
            <Badge>{news === 'first' ? 'New' : 'Record'}</Badge>
          )}
          <h2 className="text-xl leading-tight font-black">{name}</h2>
          <p className="text-[0.9375rem] leading-snug font-semibold">
            <span lang="de">{german}</span>
            {!junk && `, ${formatLong(cm)}, ${formatWeight(gramsOf(caught))}`}
          </p>
          <p className="text-sm leading-snug">
            {verdict ? verdictOn(petName, verdict) : says}
          </p>
        </div>
      </div>
      {!junk && !old && (
        <p className="text-sm">
          {canKeep
            ? `Feed it to ${petName}, cook it, or sell it to ${PUB.host} at the pub for ${formatMoney(priceOf(caught))}.`
            : `The bucket is full. Serve one to ${petName} at home, or sell some to ${PUB.host} at the pub.`}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {canKeep ? (
          <>
            <BarButton strong onClick={() => onDone(true)}>
              <Key>Space</Key>
              {isBox ? 'Take it home' : 'Keep it'}
            </BarButton>
            <BarButton onClick={() => onDone(false)}>
              <Key>Q</Key>
              {isBox ? `Hand it in for €${pays}` : 'Let it go'}
            </BarButton>
          </>
        ) : (
          <BarButton strong onClick={() => onDone(false)}>
            <Key>Space</Key>
            {junk ? `Hand it in for €${pays}` : 'Let it go'}
          </BarButton>
        )}
      </div>
    </section>
  )
}

export const Badge = ({ children }: { children: ReactNode }) => (
  <span className="justify-self-start rounded-md bg-accent px-2 text-sm font-bold">
    {children}
  </span>
)
