import type { Order } from '../../../../convex/lib/doner'

const MEAT = {
  veal: '#8a4f2c',
  chicken: '#c48a4a',
  falafel: '#8c6a2c',
} as const
const DRIPS = {
  herb: { color: '#dbe7bd', d: 'M30 57q5 14 9 3t9 0' },
  garlic: { color: '#fbf7ea', d: 'M50 56q5 16 10 3t9 1' },
  hot: { color: '#cf2f1c', d: 'M71 57q4 15 9 3t9-1' },
} as const

/** Your order, as you put it together. */
export function DonerPicture({
  order: { bread, filling, sauces, onions, extra },
  className,
}: {
  order: Order
  className?: string
}) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <ellipse cx="60" cy="110" rx="38" ry="5" fill="#14292c" opacity="0.12" />
      {bread === 'bread' && (
        <path d="M12 48a48 48 0 0 1 96 0v10H12z" fill="#b97f3f" />
      )}
      {/* Lettuce, tomato and cabbage. */}
      <path
        d="M16 56q4-14 14-9 5-11 15-4 8-9 16-1 9-8 16 1 11-6 14 4 11-3 13 9z"
        fill="#7fae45"
      />
      {[28, 60, 92].map((x) => (
        <circle key={x} cx={x} cy="50" r="7" fill="#cf4030" />
      ))}
      {[44, 76].map((x) => (
        <path
          key={x}
          d={`M${x - 8} 52q8-14 16 0`}
          stroke="#7a2f5c"
          strokeWidth="4"
          fill="none"
        />
      ))}
      {onions &&
        [36, 68, 84].map((x) => (
          <path
            key={x}
            d={`M${x - 6} 47q6-11 12 0`}
            stroke="#f3eef5"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
        ))}
      {extra &&
        [24, 52, 82, 97].map((x, index) => (
          <rect
            key={x}
            x={x}
            y={40 + (index % 2) * 4}
            width="8"
            height="8"
            rx="1.5"
            fill="#f0c35a"
            transform={`rotate(${index * 25} ${x} 44)`}
          />
        ))}
      {[20, 34, 48, 62, 76, 90].map((x, index) =>
        filling === 'falafel' ? (
          <circle key={x} cx={x + 5} cy="57" r="8" fill={MEAT.falafel} />
        ) : (
          <rect
            key={x}
            x={x - 2}
            y={52 + (index % 2) * 3}
            width="17"
            height="8"
            rx="3"
            fill={MEAT[filling]}
            transform={`rotate(${index % 2 ? 12 : -10} ${x + 6} 56)`}
          />
        ),
      )}
      {bread === 'bread' && (
        <>
          <path d="M12 60h96a48 48 0 0 1-96 0z" fill="#dba45c" />
          <path
            d="M20 82a48 48 0 0 0 80 0l-9 4-8-4-8 5-8-5-8 5-8-5-8 5-8-5-7 4z"
            fill="#cfd5d8"
          />
          {[34, 52, 70, 86].map((x) => (
            <ellipse key={x} cx={x} cy="71" rx="2.4" ry="1.4" fill="#fbeecb" />
          ))}
        </>
      )}
      {bread === 'wrap' && (
        <>
          <path d="M14 60h92L78 108H42z" fill="#ecd3a2" />
          <path d="M70 60h36L78 108H60z" fill="#dfc08a" />
          <path
            d="M28 84l9-4 9 5 9-5 9 5 9-5 9 5 10-1-14 24H42z"
            fill="#cfd5d8"
          />
        </>
      )}
      {bread === 'box' && (
        <>
          <path d="M14 60h92l-12 48H26z" fill="#f6f1e6" />
          <path d="M14 60h92l-2 8H16z" fill="#e2dac8" />
          <path d="M42 82h36" stroke="#b3261e" strokeWidth="7" />
        </>
      )}
      {sauces.map((id) => (
        <path
          key={id}
          d={DRIPS[id].d}
          stroke={DRIPS[id].color}
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
      ))}
    </svg>
  )
}
