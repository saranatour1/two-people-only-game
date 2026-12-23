import { Suspense, lazy } from 'react'
import { KASSE, isValid } from '../../../../convex/lib/insurance'
import type { Card, ShotId } from '../../../../convex/lib/insurance'
import type { Look } from '../../../../convex/lib/look'
import { SheepLogo } from './icons'
import { formatStamp } from '~/lib/format'

const Photo = lazy(() => import('./photo'))

/** One of the photos, or an empty frame until it is developed. */
export const Shot = ({ look, shot }: { look: Look; shot: ShotId }) => (
  <span className="block aspect-[11/14] w-full overflow-hidden rounded-md bg-[#e4e6e3]">
    <Suspense>
      <Photo look={look} shot={shot} />
    </Suspense>
  </span>
)

/** A Gesundheitskarte, as big as it fits. */
export function HealthCard({
  name,
  look,
  number,
  card,
  now,
}: {
  name: string
  look: Look
  number: string
  card: Card
  now: number
}) {
  const valid = isValid(card, now)
  return (
    <div className="relative flex aspect-[1.586] w-full flex-col overflow-hidden rounded-2xl bg-linear-to-br from-[#6d3f82] to-[#a873bb] p-4 text-white shadow-lg">
      <div className="flex items-center gap-2">
        <SheepLogo className="size-9 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate text-sm leading-tight font-semibold">
            {KASSE}
          </span>
          <span className="block text-xs leading-tight">Gesundheitskarte</span>
        </span>
      </div>
      <div className="mt-auto flex items-end gap-3">
        <div className="min-w-0 flex-1">
          {/* The chip, which nobody has ever found a use for. */}
          <span className="mb-2 block h-6 w-8 rounded-[5px] border border-[#a88934] bg-linear-to-br from-[#f0dc97] to-[#c9a74a]" />
          <span className="block truncate font-semibold">{name}</span>
          <span className="block text-xs tabular-nums">{number}</span>
          <span className="block text-xs tabular-nums">
            {valid ? 'Valid until' : 'Expired on'} {formatStamp(card.until)}
          </span>
        </div>
        <div className="w-[24%] shrink-0 rounded-lg bg-white p-1">
          {card.shot ? (
            <Shot look={look} shot={card.shot} />
          ) : (
            <span className="grid aspect-[11/14] place-items-center rounded-md bg-[#e4e6e3] p-1 text-center text-[10px] leading-tight font-medium text-[#4a4550]">
              Photo to follow
            </span>
          )}
        </div>
      </div>
      {!valid && (
        <span className="absolute top-[34%] left-1/2 -translate-x-1/2 -rotate-12 rounded-md border-3 border-[#ffd9d4] bg-[#a3271c] px-3 py-0.5 text-lg font-bold tracking-wide">
          EXPIRED
        </span>
      )}
    </div>
  )
}
