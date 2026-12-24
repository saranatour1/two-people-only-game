import type { ReactNode } from 'react'
import type { FoodId } from '../../../convex/lib/kitchen'

/** Half a fish, cut side up. */
const fillet = ({
  meat,
  lines,
  skin,
}: {
  meat: string
  lines: string
  skin: string
}) => (
  <>
    <path
      d="M10 74c0-20 16-34 40-34 26 0 46 12 60 28v14c-14 12-34 20-60 20-24 0-40-10-40-28z"
      fill={skin}
    />
    <path
      d="M10 68c0-18 16-30 40-30 26 0 46 12 60 26v8c-14 12-34 20-60 20-24 0-40-8-40-24z"
      fill={meat}
    />
    <path
      d="M30 48l12 18-12 18M50 44l12 22-12 22M70 48l10 18-10 18M88 56l6 11-6 11"
      stroke={lines}
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </>
)

/** Pictures of what people eat, in the style of the other shop pictures. */
export const FOOD_PICTURES: Record<FoodId, ReactNode> = {
  egg: (
    <>
      {[30, 60, 90].map((x) => (
        <ellipse key={x} cx={x} cy="66" rx="14" ry="19" fill="#ecc39c" />
      ))}
      <path d="M10 72h100l-7 30H17z" fill="#a9a496" />
      <path d="M10 72h100l-2 8H12z" fill="#bdb8ab" />
    </>
  ),
  milk: (
    <>
      <path d="M38 40l10-20h24l10 20v64H38z" fill="#fbfaf5" />
      <path d="M38 40l10-20h24l10 20z" fill="#3f7fb5" />
      <rect x="46" y="12" width="28" height="9" rx="2" fill="#2f6698" />
      <rect x="38" y="80" width="44" height="24" fill="#3f7fb5" />
      <circle cx="60" cy="60" r="10" fill="#dcebf5" />
    </>
  ),
  butter: (
    <>
      <path d="M14 66l16-14h76l-14 14z" fill="#f6e39a" />
      <rect x="14" y="66" width="78" height="34" rx="3" fill="#ecce6c" />
      <path d="M92 66l14-14v34l-14 14z" fill="#d9b750" />
      <rect x="28" y="74" width="50" height="16" rx="2" fill="#fbf4d6" />
    </>
  ),
  cheese: (
    <>
      <path d="M12 74l74-38 22 38z" fill="#f7d774" />
      <path d="M12 74h96v28H12z" fill="#ecbf45" />
      <circle cx="36" cy="88" r="7" fill="#d3a22e" />
      <circle cx="66" cy="92" r="5" fill="#d3a22e" />
      <circle cx="88" cy="84" r="8" fill="#d3a22e" />
    </>
  ),
  ham: (
    <>
      <rect x="14" y="84" width="92" height="18" rx="4" fill="#eceae4" />
      {[0, 1, 2].map((slice) => (
        <path
          key={slice}
          d="M20 84c4-16 20-22 42-22s38 8 38 22z"
          transform={`translate(${slice * 3 - 3} ${-slice * 9})`}
          fill={['#d98d86', '#e6a39b', '#efb7af'][slice]}
          stroke="#f8e3dc"
          strokeWidth="3"
        />
      ))}
    </>
  ),
  tomato: (
    <>
      {[
        [38, 78],
        [82, 78],
        [60, 58],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="23" fill="#d13a2a" />
          <path
            d={`M${x} ${y - 14}l-12-4M${x} ${y - 14}l12-4M${x} ${y - 14}v-12`}
            stroke="#4a7d35"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  ),
  bread: (
    <>
      <path
        d="M16 84c0-26 20-42 46-42s42 14 42 34c0 16-14 26-44 26S16 98 16 84z"
        fill="#c07a36"
      />
      <path
        d="M40 56l10 18M58 50l10 18M76 52l8 16"
        stroke="#f0d3a0"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </>
  ),
  noodles: (
    <>
      <path d="M40 16h40l4 88H36z" fill="#e9c878" />
      {[46, 53, 60, 67, 74].map((x) => (
        <path key={x} d={`M${x} 18v84`} stroke="#c99f45" strokeWidth="2" />
      ))}
      <rect x="35" y="46" width="50" height="32" fill="#2f5f9c" />
      <rect x="43" y="56" width="34" height="12" rx="2" fill="#f7f3e6" />
    </>
  ),
  flour: (
    <>
      <path d="M32 26h56l4 78H28z" fill="#f3ede0" />
      <path d="M32 26l6-10h44l6 10z" fill="#ddd5c3" />
      <circle cx="60" cy="66" r="19" fill="#c9502f" />
      <path
        d="M60 78V54M60 64l-8-7M60 64l8-7M60 72l-8-7M60 72l8-7"
        stroke="#f7e2ad"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </>
  ),
  potato: (
    <>
      <ellipse cx="38" cy="84" rx="25" ry="18" fill="#b98d5a" />
      <ellipse cx="82" cy="84" rx="25" ry="18" fill="#a87d4d" />
      <ellipse cx="60" cy="62" rx="26" ry="18" fill="#c79b67" />
      {[
        [52, 58],
        [68, 66],
        [30, 82],
        [88, 80],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="2.5" fill="#7d5a34" />
      ))}
    </>
  ),
  beer: (
    <>
      <path
        d="M53 12h14v26c0 8 11 12 11 26v40H42V64c0-14 11-18 11-26z"
        fill="#6b3a18"
      />
      <rect x="51" y="8" width="18" height="9" rx="3" fill="#d2a53c" />
      <rect x="42" y="68" width="36" height="24" fill="#f0e2b8" />
      <circle cx="60" cy="80" r="7" fill="#c9502f" />
    </>
  ),
  wine: (
    <>
      <path
        d="M54 8h12v32c0 7 12 9 12 22v42H42V62c0-13 12-15 12-22z"
        fill="#1f3d2a"
      />
      <path d="M53 6h14v18H53z" fill="#8c1f2b" />
      <rect x="42" y="66" width="36" height="28" fill="#efe6d2" />
      <path d="M50 88V76h4v-4h4v4h4v-4h4v4h4v12z" fill="#7b6a4a" />
    </>
  ),
  onion: (
    <>
      <path
        d="M60 14c2 18 6 22 18 28 14 7 22 18 22 32 0 19-18 30-40 30S20 93 20 74c0-14 8-25 22-32 12-6 16-10 18-28z"
        fill="#c98b3f"
      />
      <path
        d="M60 40c-14 14-20 36-12 62M60 40c14 14 20 36 12 62"
        stroke="#a56a2a"
        strokeWidth="3"
        fill="none"
      />
    </>
  ),
  fish: fillet({ meat: '#f3e6d8', lines: '#d3b9a8', skin: '#8b8a72' }),
  salmon: fillet({ meat: '#ee8157', lines: '#fbd3b8', skin: '#7f8d95' }),
}
