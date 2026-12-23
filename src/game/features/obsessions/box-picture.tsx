/** A closed box, drawn like the pictures in the shop. */
export const ClosedBoxPicture = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <ellipse cx="60" cy="104" rx="42" ry="6" fill="#14292c" opacity="0.12" />
    <path d="M18 42l42 14v48L18 88z" fill="#b98d62" />
    <path d="M102 42L60 56v48l42-16z" fill="#a27a52" />
    <path d="M18 42l42-14 42 14-42 14z" fill="#d1a678" />
    <path d="M38 35l42 14v13l8-3V46L46 32z" fill="#e8d9b0" />
    <path
      d="M33 66c0-7 11-6 10 1-.6 4-5 4-5 9m0 6v.5"
      stroke="#5f4327"
      strokeWidth="4"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
)
