type IconProps = { className?: string }

const shared = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '2',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
} as const

export const TownIcon = ({ className = 'size-5' }: IconProps) => (
  <svg {...shared} className={className}>
    <path d="M9 14H7l-4 3.5V5h13v5M9 10h12v8.5h-1.5V21L16 18.5H9z" />
  </svg>
)

export const EnlargeIcon = ({ className = 'size-5' }: IconProps) => (
  <svg {...shared} className={className}>
    <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
  </svg>
)
