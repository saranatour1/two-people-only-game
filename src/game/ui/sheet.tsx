import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { stopWalking } from '../world/walker'
import { CrossIcon } from './icons'

/** Looks like a phone, and lies right above the button that opens it. */
export const PHONE =
  'mr-4 mb-28 max-h-[calc(100dvh-9rem)] w-[min(23.75rem,calc(100vw-2rem))] rounded-[2.25rem] border-8 border-foreground shadow-none backdrop:bg-transparent'

/** A native dialog: it keeps the focus inside, and Escape closes it. */
export function Sheet({
  title,
  aside,
  className,
  onClose,
  children,
}: {
  title: string
  aside?: ReactNode
  className?: string
  /** Without it, the only way out is through. */
  onClose?: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    element.showModal()
    // So that the arrow keys work right away.
    element.querySelector<HTMLElement>('[data-slot="tiles-tile"]')?.focus()
    return () => element.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose?.()
      }}
      // Browsers let Escape through in the end, even past onCancel.
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !onClose) event.preventDefault()
      }}
      onClose={() => {
        const element = dialog.current
        if (!element || element.open) return
        if (onClose) onClose()
        else element.showModal()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose?.()
      }}
      className={cn(
        'm-auto max-h-[calc(100dvh-2rem)] animate-in flex-col overflow-hidden rounded-3xl bg-card p-0 text-card-foreground shadow-2xl duration-150 zoom-in-95 backdrop:bg-foreground/55 open:flex motion-reduce:animate-none',
        className,
      )}
    >
      <div className="flex min-h-0 flex-col">
        <header className="flex items-center gap-4 border-b-4 border-foreground bg-primary py-2.5 pr-3.5 pl-5 text-primary-foreground">
          <h2 className="mr-auto text-xl leading-tight font-black text-balance">
            {title}
          </h2>
          {aside}
          {onClose && (
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="press grid size-9 shrink-0 place-items-center rounded-xl bg-card text-card-foreground focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-accent"
            >
              <CrossIcon />
            </button>
          )}
        </header>
        <div className="min-h-0 overflow-y-auto px-5 pt-4 pb-5">{children}</div>
      </div>
    </dialog>
  )
}
