import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { stopWalking } from '../world/walker'
import { CrossIcon } from './icons'

export const PHONE =
  'mr-4 mb-28 max-h-[calc(100dvh-9rem)] w-[min(23.75rem,calc(100vw-2rem))] rounded-[2.25rem] border-8 border-foreground shadow-none backdrop:bg-transparent touch:mr-[calc(1rem+env(safe-area-inset-right))] touch:mb-4 touch:max-h-[calc(100dvh-2rem)] sideways:mb-3 sideways:max-h-[calc(100dvh-1.5rem)] sideways:rounded-3xl sideways:border-4'

const FROM_BELOW =
  'upright:mx-0 upright:mt-auto upright:mb-0 upright:max-h-[calc(100dvh-3.75rem)] upright:w-full upright:max-w-none upright:rounded-t-3xl upright:rounded-b-none upright:border-0 upright:pb-[env(safe-area-inset-bottom)] upright:shadow-2xl'

export function Sheet({
  title,
  aside,
  className,
  closesOutside = true,
  onClose,
  children,
}: {
  title: string
  aside?: ReactNode
  className?: string
  closesOutside?: boolean
  onClose?: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    element.showModal()
    element
      .querySelector<HTMLElement>('[data-first], [data-slot="tiles-tile"]')
      ?.focus()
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
        if (closesOutside && event.target === dialog.current) onClose?.()
      }}
      className={cn(
        'm-auto max-h-[calc(100dvh-2rem)] animate-in flex-col overflow-hidden rounded-3xl bg-card p-0 text-card-foreground shadow-2xl duration-150 zoom-in-95 backdrop:bg-foreground/55 open:flex motion-reduce:animate-none',
        className,
        FROM_BELOW,
      )}
    >
      <div className="flex min-h-0 flex-col">
        <header className="flex items-center gap-4 border-b-4 border-foreground bg-primary py-2.5 pr-3.5 pl-5 text-primary-foreground sideways:py-1.5">
          <h2 className="mr-auto text-xl leading-tight font-black text-balance">
            {title}
          </h2>
          {aside}
          {onClose && (
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="press grid size-9 shrink-0 touch:size-11 place-items-center rounded-xl bg-card text-card-foreground focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-accent"
            >
              <CrossIcon />
            </button>
          )}
        </header>
        <div className="scrolls min-h-0 pt-4 pb-5">{children}</div>
      </div>
    </dialog>
  )
}
