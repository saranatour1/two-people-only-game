import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { stopWalking } from '../world/walker'
import { CrossIcon } from './icons'

/** Looks like a phone, and lies right above the button that opens it. */
export const PHONE =
  'mr-4 mb-19 max-h-[calc(100dvh-9.25rem)] w-[min(23.75rem,calc(100vw-2rem))] rounded-[2.25rem] border-8 border-[#17191b] backdrop:bg-transparent'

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
        'm-auto max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-2xl bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/45 open:flex',
        className,
      )}
    >
      <div className="flex min-h-0 flex-col">
        <header className="flex items-center gap-4 px-5 pt-4 pb-3">
          <h2 className="mr-auto text-lg font-semibold">{title}</h2>
          {aside}
          {onClose && (
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="grid size-9 place-items-center rounded-lg hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
            >
              <CrossIcon />
            </button>
          )}
        </header>
        <div className="min-h-0 overflow-y-auto px-5 pb-5">{children}</div>
      </div>
    </dialog>
  )
}
