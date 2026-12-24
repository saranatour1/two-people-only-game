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
  sausage: (
    <>
      <rect x="12" y="82" width="96" height="20" rx="4" fill="#eceae4" />
      {[
        [78, '#c17a4f'],
        [54, '#cf8d63'],
      ].map(([y, color]) => (
        <g key={y}>
          <path
            d={`M26 ${y}c20 10 48 10 68 0`}
            stroke={color as string}
            strokeWidth="21"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M40 ${Number(y) - 3}l7 11M57 ${y}l7 11M74 ${Number(y) - 2}l7 10`}
            stroke="#8a4a28"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  ),
  quark: (
    <>
      <path d="M26 40h68l-8 64H34z" fill="#fbfaf5" />
      <path d="M29 62h62l-4 28H33z" fill="#3f8f5a" />
      <rect x="20" y="30" width="80" height="12" rx="5" fill="#2f7546" />
      <path d="M46 78c4-10 24-10 28 0-6 6-22 6-28 0z" fill="#fbfaf5" />
    </>
  ),
  mushroom: (
    <>
      {[
        [36, 84, 1],
        [86, 86, 0.9],
        [60, 62, 1.1],
      ].map(([x, y, size]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          <path d="M-8-4h16l3 22h-22z" fill="#f6efe2" />
          <path d="M-26 0c0-20 12-28 26-28S26-20 26 0z" fill="#d9c09a" />
          <path d="M-26 0h52c-8 6-44 6-52 0z" fill="#b2946a" />
        </g>
      ))}
    </>
  ),
  carrot: (
    <>
      {[-24, 0, 24].map((turn) => (
        <g key={turn} transform={`rotate(${turn} 60 100)`}>
          <path
            d="M60 40l-9-20M60 40V14M60 40l9-20"
            stroke="#4a7d35"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M50 42c4-5 16-5 20 0l-7 58c-1 4-5 4-6 0z"
            fill={turn ? '#e57420' : '#f08a35'}
          />
          <path
            d="M54 56h7M58 72h7"
            stroke="#c25c14"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  ),
  apple: (
    <>
      {[
        [38, 80, '#c8402f'],
        [84, 80, '#b9382c'],
        [61, 56, '#d4503a'],
      ].map(([x, y, color]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path
            d="M0-16c8-8 24-4 24 12C24 14 10 24 0 20-10 24-24 14-24-4c0-16 16-20 24-12z"
            fill={color as string}
          />
          <path
            d="M0-14c0-6 2-10 5-13"
            stroke="#5b3a22"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M4-20c4-8 12-8 15-7-2 7-8 10-15 7z" fill="#5f8f4a" />
          <ellipse cx="-11" cy="-4" rx="4" ry="7" fill="#e88a6c" />
        </g>
      ))}
    </>
  ),
  rice: (
    <>
      <rect x="32" y="18" width="56" height="86" rx="3" fill="#2f7d6b" />
      <rect x="32" y="18" width="56" height="12" rx="3" fill="#246354" />
      <rect x="40" y="60" width="40" height="34" rx="6" fill="#f6f1e2" />
      <path
        d="M47 70l6 3M60 67l6-2M71 74l-5 4M50 84l6-3M63 86l7 1M57 77l5 1"
        stroke="#cdbf98"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect x="40" y="38" width="40" height="12" rx="2" fill="#f7f3e6" />
    </>
  ),
  lentils: (
    <>
      <rect x="32" y="18" width="56" height="86" rx="3" fill="#c26a2c" />
      <rect x="32" y="18" width="56" height="12" rx="3" fill="#9c5120" />
      <rect x="40" y="60" width="40" height="34" rx="6" fill="#dcc08a" />
      {[
        [48, 69],
        [60, 67],
        [72, 71],
        [54, 79],
        [67, 81],
        [47, 87],
        [59, 88],
        [73, 89],
      ].map(([x, y]) => (
        <ellipse key={`${x}${y}`} cx={x} cy={y} rx="5" ry="4" fill="#6b4a26" />
      ))}
      <rect x="40" y="38" width="40" height="12" rx="2" fill="#f7f3e6" />
    </>
  ),
  kraut: (
    <>
      <path
        d="M34 34h52c6 6 8 10 8 18v44c0 5-4 8-8 8H34c-4 0-8-3-8-8V52c0-8 2-12 8-18z"
        fill="#e6dba4"
      />
      <path
        d="M36 46c10 6 20-4 30 2s14 2 20-2M34 96c12-6 20 4 30-2s16 0 22 2"
        stroke="#c4b56c"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <rect x="32" y="20" width="56" height="15" rx="4" fill="#b8232a" />
      <rect x="26" y="56" width="68" height="32" fill="#f7f1dc" />
      <path d="M60 60c14 0 18 14 0 24-18-10-14-24 0-24z" fill="#7fae48" />
      <path d="M60 62v20" stroke="#dbe8b8" strokeWidth="3" />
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
