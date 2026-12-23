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

/** A blue light, going round. */
export const BeaconIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M7 17v-4a5 5 0 0 1 10 0v4M4 20.5h16M5 17h14M12 2.5V5M3.5 6l1.8 1.6M20.5 6l-1.8 1.6" />
  </Icon>
)
