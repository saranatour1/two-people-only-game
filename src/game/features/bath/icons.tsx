import type { ReactNode } from 'react'

const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    className="size-5 shrink-0"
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

export const ShowerIcon = () => (
  <Icon>
    <path d="M4 21V7a4 4 0 0 1 8 0M7.5 11a4.5 4.5 0 0 1 9 0zM9 14.5v2M12 14.5v4M15 14.5v2" />
  </Icon>
)
export const ShampooIcon = () => (
  <Icon>
    <path d="M8 10h8v9a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2zM10 10V7h4v3M12 7V4h4M8 14.5h8" />
  </Icon>
)
export const StrokeIcon = () => (
  <Icon>
    <path d="M7 12V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V12V8.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-3 0-4.5-1.5-6-4l-2-3.5a1.5 1.5 0 0 1 2.5-1.5z" />
  </Icon>
)
export const TowelIcon = () => (
  <Icon>
    <path d="M3 4h18M6 4v15h12V4M6 15h12M12 4v11" />
  </Icon>
)
