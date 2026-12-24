import type { ReactNode } from 'react'
import { FOOD_PICTURES } from './food-pictures'

/** Shop pictures, drawn to match what you carry in the flat. */
export function ItemPicture({ itemId }: { itemId: string }) {
  return (
    <svg viewBox="0 0 120 120" className="size-full" aria-hidden="true">
      <ellipse cx="60" cy="104" rx="40" ry="6" fill="#14292c" opacity="0.12" />
      {PICTURES[itemId]}
    </svg>
  )
}

const PICTURES: Record<string, ReactNode> = {
  ...FOOD_PICTURES,
  kibble: (
    <>
      <path d="M34 26h52l5 78H29z" fill="#8a5a33" />
      <path d="M34 26l5-9h42l5 9z" fill="#6e4526" />
      <rect x="42" y="46" width="36" height="34" rx="4" fill="#f1e2c4" />
      {[50, 60, 70].map((x) => (
        <circle
          key={x}
          cx={x}
          cy={63 + ((x / 10) % 2) * 5}
          r="4.5"
          fill="#a4683a"
        />
      ))}
    </>
  ),
  tuna: (
    <>
      <path d="M20 62v28c0 9 18 15 40 15s40-6 40-15V62z" fill="#3f7fa6" />
      <ellipse cx="60" cy="62" rx="40" ry="15" fill="#d5dadc" />
      <ellipse cx="60" cy="62" rx="32" ry="11" fill="#b9c1c4" />
      <path
        d="M40 88c8-8 22-8 30 0 3-3 6-5 9-5-2 5-2 8 0 12-3 0-6-2-9-5-8 7-22 6-30-2z"
        fill="#eaf3f6"
      />
    </>
  ),
  stew: (
    <>
      <path d="M36 18h48l4 86H32z" fill="#c4552f" />
      <path d="M36 18h48v9H36z" fill="#9c3f20" />
      <ellipse cx="60" cy="68" rx="19" ry="17" fill="#f3d9a4" />
      <circle cx="54" cy="65" r="6" fill="#d98b45" />
      <circle cx="67" cy="71" r="6" fill="#8fa53a" />
    </>
  ),
  pate: (
    <>
      <path d="M16 72v14c0 8 20 13 44 13s44-5 44-13V72z" fill="#d8a24a" />
      <ellipse cx="60" cy="72" rx="44" ry="14" fill="#efc270" />
      <ellipse cx="60" cy="71" rx="35" ry="10" fill="#e79a86" />
      <path
        d="M44 70c8 4 20-4 32 1"
        stroke="#c97462"
        strokeWidth="3"
        fill="none"
      />
    </>
  ),
  raw: (
    <>
      <path d="M46 68l8-22 14 12 14-8 6 20z" fill="#c14c48" />
      <circle cx="50" cy="60" r="12" fill="#b03a3a" />
      <circle cx="72" cy="62" r="11" fill="#cf5f59" />
      <path d="M62 44c8-12 18-10 20-8-2 8-10 12-20 8z" fill="#5f8f4a" />
      <path d="M20 66h80c0 24-16 38-40 38S20 90 20 66z" fill="#d9cdb4" />
    </>
  ),
  vet: (
    <>
      <rect x="30" y="30" width="60" height="74" rx="6" fill="#ffffff" />
      <rect x="26" y="20" width="68" height="16" rx="5" fill="#2f6da8" />
      <path d="M54 52h12v12h12v12H66v12H54V76H42V64h12z" fill="#2f6da8" />
    </>
  ),
  cream: (
    <g transform="rotate(18 60 60)">
      <path d="M52 14h16v12l14 18v58H38V44l14-18z" fill="#2f78b7" />
      <path d="M38 96h44v8H38z" fill="#f7efe2" />
      <path d="M52 14h16v6H52z" fill="#f0c4a4" />
      <rect x="44" y="50" width="32" height="38" rx="4" fill="#fff3df" />
      <path
        d="M49 69c5-9 14-9 19-2l4-4v12l-4-4c-5 7-14 7-19-2z"
        fill="#d8604a"
      />
    </g>
  ),
  wand: (
    <>
      <path
        d="M24 98L76 40"
        stroke="#6e4a32"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path d="M76 40c0-16 14-26 24-24-2 12-8 24-24 24z" fill="#d9564a" />
      <path d="M76 40c-10-10-6-24 2-28 6 8 6 20-2 28z" fill="#e7b13d" />
      <path d="M76 40c10 2 22 10 20 20-10 0-20-8-20-20z" fill="#2f8f86" />
    </>
  ),
  mouse: (
    <>
      <path
        d="M22 88c0-24 18-38 40-38 20 0 36 14 36 38 0 10-76 10-76 0z"
        fill="#8e979b"
      />
      <circle cx="78" cy="48" r="12" fill="#d98a8a" />
      <circle cx="56" cy="44" r="10" fill="#d98a8a" />
      <circle cx="84" cy="72" r="4" fill="#14292c" />
      <path
        d="M22 88C8 88 10 70 18 70"
        stroke="#5c6569"
        strokeWidth="4"
        fill="none"
      />
      <circle cx="44" cy="74" r="6" fill="#7be0c3" />
    </>
  ),
  tree: (
    <>
      <path
        d="M46 98V74M72 74V52M46 52V32M66 32V18"
        stroke="#d8c39a"
        strokeWidth="9"
      />
      {[
        [26, 96, 68],
        [32, 72, 54],
        [34, 50, 50],
        [36, 30, 44],
        [46, 13, 36],
      ].map(([x, y, width]) => (
        <rect
          key={y}
          x={x}
          y={y}
          width={width}
          height="8"
          rx="3"
          fill="#b89b6b"
        />
      ))}
    </>
  ),
  castle: (
    <>
      <path d="M34 58h52v46H34z" fill="#7b3f64" />
      <path d="M34 58v-9h10v9h6v-9h10v9h6v-9h10v9h10v-9" fill="#7b3f64" />
      <rect x="18" y="44" width="22" height="60" fill="#8b4a72" />
      <rect x="80" y="44" width="22" height="60" fill="#8b4a72" />
      <path d="M14 46l15-28 15 28zM76 46l15-28 15 28z" fill="#d9a441" />
      <path d="M48 104V86c0-16 24-16 24 0v18z" fill="#2a1522" />
    </>
  ),
}
