/** Somebody with their arms stretched out, and the moon. */
export const SleepwalkIcon = ({
  className = 'size-5',
}: {
  className?: string
}) => (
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
    <circle cx="8" cy="5" r="2.5" />
    <path d="M8 10.5v5l-3 5.5M8 15.5l3.5 5.5M8 11h8M21 4.5a3 3 0 1 1-3.5-2.9A2.4 2.4 0 0 0 21 4.5z" />
  </svg>
)
