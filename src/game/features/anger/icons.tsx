import type { ReactNode } from 'react'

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

export const StormIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M7 15.5a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.6.8 3.6 3.6 0 0 1 .3 7.2" />
    <path d="M12.8 11.5l-3 4.5h4l-2.6 4.5" />
  </Icon>
)
export const MasksIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 4.5c3 1.2 6 1.2 9 0v5.5c0 3.4-1.7 5.7-4.5 6.8C5.2 15.7 3.5 13.4 3.5 10z" />
    <path d="M6 8.5h.8M9.3 8.5h.8M6.2 12.3c1.2-1 2.5-1 3.7 0" />
    <path d="M15.5 7.7c1.7.3 3.4.1 5-.5v5.3c0 3.4-1.7 5.7-4.5 6.8-1.3-.5-2.4-1.3-3.2-2.3" />
  </Icon>
)
export const ArmsIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="4.8" r="2.6" />
    <path d="M7 20.5v-4.5M17 20.5v-4.5M4.5 14.5c0-2.8 1.5-4.5 4-4.5h7c2.5 0 4 1.7 4 4.5M4.5 14.5l9.5 1.5M19.5 14.5L10 16" />
  </Icon>
)
export const SlamIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 20.5h12M6 20.5v-17h8v17M11.3 12v.5M17.5 7l3-1.5M18 12h3M17.5 17l3 1.5" />
  </Icon>
)
export const PillowIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8.5 7c4 1 8 1 12 0-1 4-1 8 0 12-4-1-8-1-12 0 1-4 1-8 0-12zM2.5 9.5h3M1.5 13h4M2.5 16.5h3" />
  </Icon>
)
export const SilentIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 5h16v11h-8.5L7 20v-4H4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" />
  </Icon>
)
export const SofaIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 11V7.5A1.5 1.5 0 0 1 6.5 6h11A1.5 1.5 0 0 1 19 7.5V11M3 11.5a1.5 1.5 0 0 1 3 0V14h12v-2.5a1.5 1.5 0 0 1 3 0V18H3zM5 18v2M19 18v2" />
  </Icon>
)
export const FlowersIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="7" r="1.5" />
    <path d="M12 5.5a2 2 0 1 1 1.5 2.2 2 2 0 1 1-3 0A2 2 0 1 1 12 5.5zM12 10.5v10M12 17c-3 0-4.5-1.5-5-4 3 0 4.5 1.5 5 4zM12 18.5c2.5 0 4-1.3 4.5-3.5-2.5 0-4 1.3-4.5 3.5z" />
  </Icon>
)
export const ChocolatesIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 7h17v11h-17zM9.2 7v11M14.8 7v11M3.5 12.5h17" />
  </Icon>
)
export const CurtainIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M7 4.5l12 7.5-12 7.5z" />
  </Icon>
)
