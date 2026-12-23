/** A speech bubble with something loud in it. */
export const RantIcon = ({ className = 'size-5' }: { className?: string }) => (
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
    <path d="M4 4.5h16v11.5h-8.5L7 20v-4H4zM12 7.5v3.2M12 13v.1" />
  </svg>
)

export const VoteIcon = ({ down = false }: { down?: boolean }) => (
  <svg
    viewBox="0 0 24 24"
    className="size-5"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      d="M12 5l8 9h-5v5H9v-5H4z"
      transform={down ? 'rotate(180 12 12)' : undefined}
    />
  </svg>
)
