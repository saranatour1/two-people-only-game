import type { ReactNode } from 'react'

type IconProps = { className?: string }

const Icon = ({
  className = 'size-5',
  children,
}: IconProps & { children: ReactNode }) => (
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

/** Round and round, always about the same thing. */
export const SpiralIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12.5 12a1.5 1.5 0 0 1-3 0 3.5 3.5 0 0 1 7 0 5.5 5.5 0 0 1-11 0 7.5 7.5 0 0 1 15 0 9.3 9.3 0 0 1-4.5 8" />
  </Icon>
)
export const TagIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 4.5v7l9 9 8-8-9-9h-7a1 1 0 0 0-1 1z" />
    <circle cx="8" cy="8.5" r="1.2" />
  </Icon>
)
export const GrumpyIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8 16.5c1-1.6 2.4-2.3 4-2.3s3 .7 4 2.3M7.5 8.5l3 1.5M16.5 8.5l-3 1.5" />
  </Icon>
)
