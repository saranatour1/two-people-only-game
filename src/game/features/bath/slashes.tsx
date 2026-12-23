/** Four claws across the picture. Gone before you know it. */
export const Slashes = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 z-50 animate-out bg-destructive/15 fill-mode-forwards duration-700 fade-out"
  >
    <svg
      viewBox="0 0 100 60"
      preserveAspectRatio="none"
      className="size-full"
      fill="#a3180f"
    >
      {[0, 11, 22, 33].map((x, index) => (
        <path
          key={x}
          d={`M${30 + x} ${8 + index * 2} Q${27 + x} 30 ${16 + x} ${50 - index * 2} Q${25.5 + x} 30 ${30 + x} ${8 + index * 2}z`}
        />
      ))}
    </svg>
  </div>
)
