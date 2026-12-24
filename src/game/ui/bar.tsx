import { cn } from 'cn'
import type { CSSProperties, Ref } from 'react'

/** How full, how far or how long still. What it measures is said beside it. */
export function Bar({
  share,
  className,
  color = 'bg-primary',
  fill,
}: {
  /** From 0 to 1. Left out where `fill` is moved from outside. */
  share?: number
  className?: string
  color?: string
  fill?: Ref<HTMLSpanElement>
}) {
  return (
    <span
      className={cn(
        'block h-3.5 overflow-hidden rounded-full bg-secondary pressed',
        className,
      )}
    >
      <span
        ref={fill}
        className={cn(
          'block h-full rounded-full transition-transform duration-500 motion-reduce:transition-none',
          color,
        )}
        style={share === undefined ? undefined : shifted(share)}
      />
    </span>
  )
}

/** Moved and not squeezed, so that its end stays round. */
export const shifted = (share: number): CSSProperties => ({
  transform: `translateX(${(Math.min(1, Math.max(0, share)) - 1) * 100}%)`,
})
