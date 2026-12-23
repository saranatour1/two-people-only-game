import { cn } from 'cn'
import type { ReactNode } from 'react'
import { card } from './hud'
import { HandsIcon, MapIcon } from './icons'
import { Key } from './key'
import type { InHand } from '../features/feature'

/** What you hold or have in your bag, what it is for, and how to put it back. */
export function InHandBar({
  name,
  hint,
  Icon = HandsIcon,
  picture,
  inBag = false,
  putBack,
  onPutBack,
  onShow,
}: InHand & {
  /** Drawn in color, instead of the icon. */
  picture?: ReactNode
  inBag?: boolean
  /** What Q does with it, if it does anything. */
  putBack?: string | null
  onPutBack: () => void
  /** Shows on the map where it goes. */
  onShow?: () => void
}) {
  const where = inBag ? 'In your bag' : 'In your hands'
  return (
    <section
      aria-label={where}
      className={cn(
        card,
        'absolute bottom-4 left-1/2 z-20 flex max-w-[calc(100vw-38rem)] -translate-x-1/2 items-center gap-3.5 px-3 py-2.5',
      )}
    >
      <span className="grid size-13 shrink-0 place-items-center rounded-xl bg-muted text-primary">
        {picture ? (
          <span className="size-12">{picture}</span>
        ) : (
          <Icon className="size-7.5" />
        )}
      </span>
      <div className="grid min-w-0 pr-2.5">
        <p className="text-[0.8125rem] leading-tight text-muted-foreground">
          {where}
        </p>
        <p className="truncate text-[1.0625rem] leading-snug font-semibold">
          {name}
        </p>
        {hint && <p className="text-sm leading-snug">{hint}</p>}
      </div>
      {onShow ? (
        <BarButton onClick={onShow}>
          <MapIcon className="size-5" />
          Show me
        </BarButton>
      ) : (
        putBack && (
          <BarButton onClick={onPutBack}>
            <Key>Q</Key>
            {putBack}
          </BarButton>
        )
      )}
    </section>
  )
}

export function BarButton({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-11 shrink-0 items-center gap-2.5 rounded-xl bg-muted pr-3.5 pl-2.5 text-[0.9375rem] font-semibold whitespace-nowrap hover:bg-border focus-visible:outline-3 focus-visible:outline-ring"
    >
      {children}
    </button>
  )
}
