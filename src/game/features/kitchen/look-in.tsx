import { useEffect, useRef, useState } from 'react'
import { CrossIcon } from '../../ui/icons'
import { Key } from '../../ui/key'
import { standAt, stopWalking } from '../../world/walker'
import { MAX_ARMFUL } from './items'
import { STORES } from './places'
import type { StoreId } from './places'
import { RUMMAGE, view } from './view'
import type { FeatureGame } from '../feature'

const WAYS: Record<string, readonly [right: number, down: number]> = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
}

/** The button that lies the most that way, as seen from another. */
function nextTo(from: HTMLElement, [right, down]: readonly [number, number]) {
  const middle = (element: HTMLElement) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return { x: x + width / 2, y: y + height / 2 }
  }
  const here = middle(from)
  let best: { far: number; button: HTMLElement } | null = null
  for (const button of view.buttons.values()) {
    const there = middle(button)
    const [x, y] = [there.x - here.x, there.y - here.y]
    const ahead = x * right + y * down
    const aside = Math.abs(x * down) + Math.abs(y * right)
    if (button === from || ahead < 8) continue
    const far = ahead + aside * 2.2
    if (!best || far < best.far) best = { far, button }
  }
  return best?.button
}

/**
 * An open fridge or cupboard from close by. The picture is the flat's own, with
 * the camera moved, and there is a button over everything you can take. It stays
 * open while you fill your hands.
 */
export function LookIn({
  game,
  store,
  things,
  held,
  refused,
  onTake,
  onPutBack,
  onClose,
}: {
  game: FeatureGame
  store: StoreId
  things: ReadonlyArray<{ id: string; name: string; count: number }>
  /** The names of what is in your hands already. */
  held: ReadonlyArray<string>
  /** Why the last thing stayed on its shelf. */
  refused: string | null
  onTake: (id: string) => void
  onPutBack: (index: number) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [active, setActive] = useState<string | null>(null)
  const latest = useRef({ game, onClose })
  latest.current = { game, onClose }
  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    standAt(STORES[store].stand)
    latest.current.game.pose(RUMMAGE)
    element.showModal()
    return () => {
      element.close()
      standAt(STORES[store].front)
      latest.current.game.pose(null)
    }
  }, [store])
  // Whatever you took the last one of has no button any more.
  const lastAt = useRef(0)
  const buttons = `${things.map(({ id }) => id).join()} ${held.length}`
  useEffect(() => {
    const element = dialog.current!
    const now = document.activeElement
    if (now !== element && element.contains(now)) return
    const all = element.querySelectorAll('button')
    const next = all[Math.min(lastAt.current, all.length - 1)]
    next?.focus({ preventScroll: true })
  }, [buttons])

  return (
    <dialog
      ref={dialog}
      aria-label={`The ${STORES[store].name}`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (dialog.current?.open === false) onClose()
      }}
      onKeyDown={(event) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return
        const now = document.activeElement
        if (event.code in WAYS) {
          const all = [...view.buttons.values()]
          const from = all.find((button) => button === now)
          const to = from ? nextTo(from, WAYS[event.code]) : all[0]
          to?.focus({ preventScroll: true })
        } else if (event.code === 'KeyE' && !event.repeat) {
          if (now instanceof HTMLButtonElement) now.click()
        } else if (event.code === 'KeyQ') onClose()
        else return
        event.preventDefault()
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent p-0 text-foreground outline-none backdrop:bg-transparent"
    >
      {things.map(({ id, name, count }, index) => (
        <button
          key={id}
          ref={(element) => {
            if (element) view.buttons.set(id, element)
            return () => void view.buttons.delete(id)
          }}
          type="button"
          autoFocus={index === 0}
          aria-label={count > 1 ? `${name}, ${count}` : name}
          onFocus={() => {
            lastAt.current = index
            setActive(id)
          }}
          onBlur={() => setActive((one) => (one === id ? null : one))}
          onPointerEnter={(event) =>
            event.currentTarget.focus({ preventScroll: true })
          }
          onClick={() => onTake(id)}
          className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl outline-none focus:bg-white/15 focus:ring-3 focus:ring-white"
        >
          {active === id && (
            <span className="pointer-events-none absolute bottom-full mb-2 flex items-center gap-2 rounded-xl bg-card py-1.5 pr-3.5 pl-1.5 text-base font-semibold whitespace-nowrap text-card-foreground shadow-lg">
              <Key>E</Key>
              {name}
              {count > 1 && <span className="tabular-nums">× {count}</span>}
            </span>
          )}
        </button>
      ))}
      {/* Beside the shelves, so that it covers nothing you could take. */}
      {held.length > 0 && (
        <section
          aria-label="In your hands"
          className="absolute top-1/2 right-6 grid -translate-y-1/2 justify-items-start gap-2 rounded-2xl bg-card px-3.5 py-3 text-base text-card-foreground shadow-lg max-md:top-4 max-md:right-4 max-md:left-4 max-md:flex max-md:translate-y-0 max-md:flex-wrap max-md:items-center"
        >
          <span className="font-semibold tabular-nums">
            In your hands, {held.length} of {MAX_ARMFUL}
          </span>
          {held.map((name, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Put back: ${name}`}
              onClick={() => onPutBack(index)}
              className="flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 font-semibold hover:bg-accent focus-visible:outline-3 focus-visible:outline-ring"
            >
              {name}
              <CrossIcon className="size-3.5" />
            </button>
          ))}
        </section>
      )}
      <div className="absolute bottom-6 left-1/2 grid w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 justify-items-center gap-3">
        <p role="status" className="contents">
          {refused && (
            <span className="rounded-xl bg-card px-3.5 py-1.5 text-base font-semibold text-card-foreground shadow-lg">
              {refused}
            </span>
          )}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 rounded-xl bg-card py-1.5 pr-3.5 pl-1.5 text-base font-semibold text-card-foreground shadow-lg hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
        >
          <Key>Q</Key>
          {held.length > 0 ? 'Done' : 'Close'}
          {held.length === 0 && <CrossIcon className="size-4" />}
        </button>
      </div>
    </dialog>
  )
}
