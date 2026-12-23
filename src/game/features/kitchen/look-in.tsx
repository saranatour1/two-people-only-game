import { useEffect, useRef, useState } from 'react'
import { CrossIcon } from '../../ui/icons'
import { Key } from '../../ui/key'
import { standAt, stopWalking } from '../../world/walker'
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
 * the camera moved, and there is a button over everything you can take.
 */
export function LookIn({
  game,
  store,
  things,
  onTake,
  onClose,
}: {
  game: FeatureGame
  store: StoreId
  things: ReadonlyArray<{ id: string; name: string; count: number }>
  onTake: (id: string) => void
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
          onFocus={() => setActive(id)}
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
      <button
        type="button"
        onClick={onClose}
        className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-card py-1.5 pr-3.5 pl-1.5 text-base font-semibold text-card-foreground shadow-lg hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
      >
        <Key>Q</Key>
        Close
        <CrossIcon className="size-4" />
      </button>
    </dialog>
  )
}
