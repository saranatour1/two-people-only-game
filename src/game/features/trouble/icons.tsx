import type { ReactNode } from 'react'

type Props = { className?: string }

const Icon = ({
  className = 'size-5',
  children,
}: Props & { children: ReactNode }) => (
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

export const WalletIcon = (props: Props) => (
  <Icon {...props}>
    <path d="M18 8V5H5.5a2 2 0 0 0 0 4H20v10H5.5a2 2 0 0 1-2-2V7M16 14h.5" />
  </Icon>
)
export const DropIcon = (props: Props) => (
  <Icon {...props}>
    <path d="M12 3.5c3.5 4.4 5.5 7.3 5.5 10.3a5.5 5.5 0 0 1-11 0c0-3 2-5.9 5.5-10.3z" />
  </Icon>
)
export const BellIcon = (props: Props) => (
  <Icon {...props}>
    <path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10.5 21h3" />
  </Icon>
)
export const MessageIcon = (props: Props) => (
  <Icon {...props}>
    <path d="M4 5h16v11h-9l-4.5 4v-4H4z" />
  </Icon>
)
export const BikeIcon = (props: Props) => (
  <Icon {...props}>
    <circle cx="5.5" cy="16" r="3.8" />
    <circle cx="18.5" cy="16" r="3.8" />
    <path d="M5.5 16l3.5-7h6l3.5 7M9 9l3 7h-6.5M12 16l3-7-1-3h2.5M7.5 6.5h3" />
  </Icon>
)
