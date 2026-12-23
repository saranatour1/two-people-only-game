import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import { BINS } from '../../../../convex/lib/trash'
import type { BinId } from '../../../../convex/lib/trash'
import { card } from '../../ui/hud'
import { TrashIcon } from '../../ui/icons'
import { BarButton } from '../../ui/bar-button'
import { Key } from '../../ui/key'
import { BIN_PLACES } from './places'
import { capital } from '~/lib/format'

const INK = '#22282a'

/** The five bins as they stand there, each with its own number key. */
export function BinPicker({
  piece,
  left,
  onPick,
  onClose,
}: {
  piece: string
  /** How many pieces you still have, with this one. */
  left: number
  onPick: (bin: BinId) => void
  onClose: () => void
}) {
  const latest = useRef(onPick)
  latest.current = onPick
  // Before the game, where these keys are gestures.
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const digit = /^(?:Digit|Numpad)([1-5])$/.exec(event.code)
      if (!digit || event.ctrlKey || event.altKey || event.metaKey) return
      event.stopPropagation()
      if (!event.repeat) latest.current(BIN_PLACES[Number(digit[1]) - 1].id)
    }
    window.addEventListener('keydown', press, { capture: true })
    return () => window.removeEventListener('keydown', press, { capture: true })
  }, [])
  return (
    <section
      data-over-map
      aria-label="Which bin?"
      className={cn(
        card,
        'absolute bottom-5 left-1/2 z-20 grid -translate-x-1/2 gap-3 p-3.5',
      )}
    >
      <header className="flex items-center gap-3.5">
        <span className="grid size-13 place-items-center rounded-xl bg-white text-primary shadow-sm">
          <TrashIcon className="size-7.5" />
        </span>
        <div>
          <h2 className="text-lg leading-snug font-black">
            {piece}. Which bin?
          </h2>
          <p className="text-sm text-muted-foreground">
            {left > 1 ? `${left} pieces left` : 'The last piece'}
          </p>
        </div>
        <span className="ml-auto">
          <BarButton onClick={onClose}>
            <Key>Q</Key>
            Not now
          </BarButton>
        </span>
      </header>
      <ul className="grid w-170 max-w-[calc(100vw-4rem)] grid-cols-5 gap-3.5 max-sm:grid-cols-3">
        {BIN_PLACES.map(({ id, body, lid }, index) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onPick(id)}
              className="press grid w-full rounded-xl bg-white px-2 py-2.5 text-left focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
            >
              <span className="mb-1.5 flex items-start justify-between">
                {id === 'glass' ? (
                  <Bank body={body} lid={lid} />
                ) : (
                  <Wheelie body={body} lid={lid} />
                )}
                <Key>{index + 1}</Key>
              </span>
              <span className="font-semibold whitespace-nowrap">
                {BINS[id].name}
              </span>
              <span className="text-sm whitespace-nowrap">
                {capital(BINS[id].what)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

type Colors = { body: string; lid: string }

const Wheelie = ({ body, lid }: Colors) => (
  <svg viewBox="0 0 56 64" className="h-12" aria-hidden="true">
    <path d="M9 17h38l-4 41H13z" fill={body} />
    <path d="M5 12a3 3 0 0 1 3-3h40a3 3 0 0 1 3 3v7H5z" fill={lid} />
    <circle cx="16" cy="59" r="4.5" fill={INK} />
    <circle cx="40" cy="59" r="4.5" fill={INK} />
  </svg>
)

/** One opening for each color of glass. */
const Bank = ({ body, lid }: Colors) => (
  <svg viewBox="0 0 64 64" className="h-12" aria-hidden="true">
    <path d="M4 14h56v44H4z" fill={body} />
    <path d="M7 7h50l3 9H4z" fill={lid} />
    {['#fff', '#7fc49a', '#c08552'].map((glass, index) => (
      <circle
        key={glass}
        cx={17 + index * 15}
        cy="31"
        r="6"
        fill={INK}
        stroke={glass}
        strokeWidth="2"
      />
    ))}
  </svg>
)
