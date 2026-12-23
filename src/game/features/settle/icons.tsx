import type { ReactNode } from 'react'
import type { Job } from '../../../../convex/lib/settle'
import { BowlIcon, TrashIcon } from '../../ui/icons'
import type { Icon as IconType } from '../feature'

type IconProps = { className?: string }

function Icon({
  className = 'size-5',
  children,
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

const PanIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 13h12v2a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM15 14.5h6.5M6.5 9.5c-1-1.5 1-2 0-4M11 9.5c-1-1.5 1-2 0-4" />
  </Icon>
)
const PlateIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
  </Icon>
)
const TubIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M2.5 12h19v2a5 5 0 0 1-5 5h-9a5 5 0 0 1-5-5zM7 19l-1 2M17 19l1 2M5.5 12V6a2.5 2.5 0 0 1 5 0" />
  </Icon>
)

export const JOB_ICONS: Record<Job, IconType> = {
  feed: BowlIcon,
  bath: TubIcon,
  cook: PanIcon,
  dishes: PlateIcon,
  trash: TrashIcon,
}
