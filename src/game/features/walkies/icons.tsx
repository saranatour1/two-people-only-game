/** Four toes and what they stand on. */
export const PawIcon = ({ className = 'size-5' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="currentColor"
    aria-hidden="true"
  >
    <ellipse cx="5.2" cy="11" rx="1.9" ry="2.5" />
    <ellipse cx="9.4" cy="6.6" rx="2" ry="2.7" />
    <ellipse cx="14.6" cy="6.6" rx="2" ry="2.7" />
    <ellipse cx="18.8" cy="11" rx="1.9" ry="2.5" />
    <path d="M12 11.2c-2.9 0-5.6 3.2-5.6 5.7 0 1.8 1.3 2.7 2.8 2.7 1.1 0 1.8-.5 2.8-.5s1.7.5 2.8.5c1.500 0 2.800-.9 2.800-2.700 0-2.500-2.700-5.700-5.600-5.700z" />
  </svg>
)
