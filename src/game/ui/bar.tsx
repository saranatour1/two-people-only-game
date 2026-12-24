import { cn } from 'cn'
import type { CSSProperties, Ref } from 'react'

export function Bar({
  share,
  className,
  color = 'bg-primary',
  fill,
}: {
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

export const shifted = (share: number): CSSProperties => ({
  transform: `translateX(${(Math.min(1, Math.max(0, share)) - 1) * 100}%)`,
})
