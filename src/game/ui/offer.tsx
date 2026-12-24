import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { stopWalking } from '../world/walker'
import type { Spot } from '../world/spot'
import { Ball } from './ball'
import { Key } from './key'

/** What E does here. `open` while you pick one of several things. */
export type Offered = {
  at: Spot
  actions: ReadonlyArray<Spot>
  open: boolean
  onOpen: (open: boolean) => void
}

const pill =
  'press flex min-h-11 items-center gap-2.5 rounded-xl bg-accent py-1.5 pr-4 pl-2.5 text-base font-bold whitespace-nowrap text-accent-foreground'

/** The button on whatever is within reach, and the choice behind it. */
export function Offer({ at, actions, open, onOpen }: Offered) {
  if (open)
    return (
      <Choice
        name={at.name}
        note={at.note}
        actions={actions}
        onClose={() => onOpen(false)}
      />
    )
  const [only] = actions
  const several = actions.length > 1
  return (
    <button
      type="button"
      aria-haspopup={several ? 'menu' : undefined}
      onClick={several ? () => onOpen(true) : only.run}
      className={cn(pill, !several && only.off && 'pl-3.5')}
    >
      {(several || !only.off) && <Key>E</Key>}
      {several ? at.name : only.label}
      {several && at.note && (
        <span className="text-sm font-medium">{at.note}</span>
      )}
    </button>
  )
}

const STEPS: Record<string, number> = {
  ArrowUp: -1,
  KeyW: -1,
  ArrowDown: 1,
  KeyS: 1,
}

function Choice({
  name,
  note,
  actions,
  onClose,
}: {
  name: string | undefined
  note: string | undefined
  actions: ReadonlyArray<Spot>
  onClose: () => void
}) {
  const list = useRef<HTMLDivElement>(null)
  const buttons = () => [...(list.current?.querySelectorAll('button') ?? [])]
  useEffect(() => {
    stopWalking()
    // Until it is in front of its place, it is hidden and cannot have focus.
    const frame = requestAnimationFrame(() =>
      buttons()[0]?.focus({ preventScroll: true }),
    )
    return () => cancelAnimationFrame(frame)
  }, [])
  const latest = useRef({ actions, onClose })
  latest.current = { actions, onClose }

  // On the whole window, so that a click beside the menu does not break it.
  useEffect(() => {
    const press = (event: globalThis.KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const all = buttons()
      const now = all.indexOf(document.activeElement as HTMLButtonElement)
      if (event.code in STEPS) {
        const next = now < 0 ? 0 : now + STEPS[event.code] + all.length
        all[next % all.length]?.focus({ preventScroll: true })
      } else if (event.code === 'KeyE' && !event.repeat)
        all[Math.max(now, 0)]?.click()
      else if (event.code === 'KeyQ' || event.key === 'Escape')
        latest.current.onClose()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [])
  const keepTab = (event: KeyboardEvent) => {
    if (event.key === 'Tab') onClose()
  }
  return (
    <div
      ref={list}
      role="menu"
      aria-label={name}
      onKeyDown={keepTab}
      className="relative grid min-w-36 gap-0.5 rounded-2xl bg-card p-1.5 text-card-foreground shadow-lg"
    >
      {note && (
        <p role="presentation" className="px-3 pt-1.5 pb-1 text-sm">
          {name}, <span className="font-bold">{note}</span>
        </p>
      )}
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          role="menuitem"
          tabIndex={-1}
          onPointerEnter={(event) =>
            event.currentTarget.focus({ preventScroll: true })
          }
          onClick={() => {
            onClose()
            action.run()
          }}
          className="group flex items-center gap-2.5 rounded-lg py-2 pr-3.5 pl-2 text-left text-base font-bold whitespace-nowrap outline-none focus:bg-accent focus:text-accent-foreground focus:shadow-sm"
        >
          <span aria-hidden="true" className="hollow size-5.5 shrink-0" />
          {action.label}
        </button>
      ))}
      <Ball on=":focus > .hollow" size={16} />
    </div>
  )
}
