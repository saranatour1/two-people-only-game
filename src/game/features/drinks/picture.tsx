import type { ReactNode } from 'react'
import type { DrinkId } from '../../../../convex/lib/drinks'

const PICTURES: Record<DrinkId, ReactNode> = {
  beer: (
    <>
      <path d="M36 34h42l-4 70H40z" fill="#e2a02c" />
      <path d="M36 34h42l-1.2 18H37.2z" fill="#fffaf0" />
      <ellipse cx="57" cy="33" rx="24" ry="10" fill="#fffaf0" />
      <path d="M46 60v34M57 60v34M68 60v34" stroke="#c47f16" strokeWidth="3" />
    </>
  ),
  wine: (
    <>
      <path d="M36 18h48c2 30-6 44-24 44S34 48 36 18z" fill="#b4ccd1" />
      <path d="M36 32h48c0 20-8 30-24 30S36 52 36 32z" fill="#7a1630" />
      <path d="M60 62v36" stroke="#9db9bf" strokeWidth="5" />
      <ellipse cx="60" cy="100" rx="20" ry="5" fill="#9db9bf" />
    </>
  ),
  schnapps: (
    <>
      <path d="M40 48h40l-5 56H45z" fill="#b4ccd1" />
      <path d="M41.2 58h37.6l-3 32H44.2z" fill="#ead46a" />
    </>
  ),
}

export const DrinkPicture = ({ id }: { id: DrinkId }) => (
  <svg viewBox="0 0 120 120" className="size-full" aria-hidden="true">
    {PICTURES[id]}
  </svg>
)
