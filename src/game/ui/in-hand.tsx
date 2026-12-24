import { cn } from 'cn'
import type { ReactNode } from 'react'
import { findItem, itemName } from '../../../convex/lib/catalog'
import { featureItem } from '../features'
import type { Additions, InHand } from '../features/feature'
import { isFull } from '../spots'
import type { House } from '../types'
import { useNow } from '../use-now'
import type { Place } from '../world/levels'
import { BarButton } from './bar-button'
import { card } from './hud'
import { BoxIcon, HandsIcon, MapIcon } from './icons'
import { ItemPicture } from './item-picture'
import { Key } from './key'

/** The bar at the bottom about whatever you hold, or have in your bag. */
export function Hands({
  house,
  place,
  carrying,
  more,
  hasCall,
  onPutBack,
}: {
  house: House
  place: Place
  carrying: string | null
  /** What a feature knows about it. */
  more: Additions['inHand']
  /** On a phone the call lies where this would be. */
  hasCall: boolean
  onPutBack: () => void
}) {
  const now = useNow()
  const className = hasCall ? 'max-md:hidden' : undefined
  if (more?.inBag || !carrying)
    return (
      more && (
        <InHandBar
          {...more}
          className={className}
          onPutBack={onPutBack}
          onShow={more.run}
        />
      )
    )

  if (carrying === 'box')
    return (
      <InHandBar
        name="Cardboard box"
        hint={
          place === 'flat'
            ? `Put it on the floor for ${house.petName}.`
            : 'Give it to a neighbour.'
        }
        Icon={BoxIcon}
        className={className}
        putBack="Put it back"
        onPutBack={onPutBack}
      />
    )
  const item = findItem(carrying)
  if (item)
    return (
      <InHandBar
        name={itemName(item, house.species)}
        hint={
          item.kind === 'treat'
            ? `Hold it out to ${house.petName}.`
            : item.kind === 'toy'
              ? 'Unbox it on the rug.'
              : isFull(house, now)
                ? `Save it for when ${house.petName} is hungry.`
                : 'Serve it at the bowl in the kitchen.'
        }
        picture={<ItemPicture itemId={item.id} />}
        className={className}
        putBack="Put it back"
        onPutBack={onPutBack}
      />
    )
  const own = featureItem(carrying)
  return (
    <InHandBar
      name={more?.name ?? own?.name ?? 'Your hands are full'}
      hint={more?.hint ?? own?.hint}
      Icon={more?.Icon ?? own?.Icon}
      className={className}
      putBack={own?.putBack === undefined ? 'Put it down' : own.putBack}
      onPutBack={onPutBack}
    />
  )
}

/** What you hold or have in your bag, what it is for, and how to put it back. */
function InHandBar({
  name,
  hint,
  Icon = HandsIcon,
  picture,
  inBag = false,
  className,
  putBack,
  onPutBack,
  onShow,
}: InHand & {
  className?: string
  /** Drawn in color, instead of the icon. */
  picture?: ReactNode
  inBag?: boolean
  /** What Q does with it, if it does anything. */
  putBack?: string | null
  onPutBack: () => void
  /** Shows on the map where it goes. */
  onShow?: () => void
}) {
  return (
    <section
      data-over-map
      aria-label={inBag ? 'In your bag' : 'In your hands'}
      className={cn(
        card,
        'absolute bottom-5 left-1/2 z-20 flex max-w-[calc(100vw-32rem)] -translate-x-1/2 items-center gap-3.5 px-3.5 py-3 max-md:bottom-28 max-md:w-max max-md:max-w-[calc(100vw-2rem)]',
        className,
      )}
    >
      <span className="grid size-15 shrink-0 place-items-center rounded-xl bg-white text-primary shadow-sm">
        {picture ? (
          <span className="size-13">{picture}</span>
        ) : (
          <Icon className="size-7.5" />
        )}
      </span>
      <div className="grid min-w-0 pr-2.5">
        <p className="text-lg leading-snug font-black wrap-break-word">
          {name}
        </p>
        {hint && <p className="text-sm leading-snug">{hint}</p>}
      </div>
      {onShow ? (
        <BarButton strong onClick={onShow}>
          <MapIcon className="size-5" />
          Show me
        </BarButton>
      ) : (
        putBack && (
          <BarButton onClick={onPutBack}>
            <Key>Q</Key>
            {putBack}
          </BarButton>
        )
      )}
    </section>
  )
}
