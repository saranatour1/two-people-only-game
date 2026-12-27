import { cn } from 'cn'
import type { ComponentProps } from 'react'
import type { Icon } from '../features/feature'

export function RoundButton({
  Icon,
  label,
  className,
  ...props
}: {
  Icon: Icon
  label: string
  className: string
} & Pick<
  ComponentProps<'button'>,
  'onClick' | 'aria-expanded' | 'aria-controls'
>) {
  return (
    <button
      type="button"
      data-over-map
      aria-label={label}
      {...props}
      className={cn(
        'press grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-accent',
        className,
      )}
    >
      <Icon className="size-5.5" />
    </button>
  )
}
