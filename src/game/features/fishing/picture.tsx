import { cn } from 'cn'
import { useEffect, useState } from 'react'
import type { CatchId } from '../../../../convex/lib/fishing'
import { PICTURE_HEIGHT_SHARE, pictureOf } from './paint'

const pictures = new Map<CatchId, string>()

/** Painted once, the first time that somebody looks at it. */
export function CatchPicture({
  id,
  isUnknown = false,
  className,
}: {
  id: CatchId
  /** Only its outline, for one that nobody has caught yet. */
  isUnknown?: boolean
  className?: string
}) {
  const [picture, setPicture] = useState(() => pictures.get(id))
  useEffect(() => {
    const known = pictures.get(id) ?? pictureOf(id, 400).toDataURL()
    pictures.set(id, known)
    setPicture(known)
  }, [id])
  return (
    <span
      className={cn('block', className)}
      style={{ aspectRatio: `1 / ${PICTURE_HEIGHT_SHARE}` }}
    >
      {picture && (
        <img
          src={picture}
          alt=""
          className={cn('size-full', isUnknown && 'opacity-20 brightness-0')}
        />
      )}
    </span>
  )
}
