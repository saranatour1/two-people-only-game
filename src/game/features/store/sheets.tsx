import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import type { Item } from '../../../../convex/lib/catalog'
import { isFood, stockOf } from '../../../../convex/lib/kitchen'
import type { Kitchen } from '../../../../convex/lib/kitchen'
import {
  MAX_BASKET,
  linesOf,
  totalOf,
  wareName,
  without,
} from '../../../../convex/lib/store'
import type { Ware } from '../../../../convex/lib/store'
import type { FeatureGame } from '../feature'
import type { House } from '../../types'
import { useAction } from '../../use-action'
import { showInView } from '../../use-current'
import { ItemPicture } from '../../ui/item-picture'
import { Sheet } from '../../ui/sheet'
import { beep, till } from './sounds'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'
import { useHome } from '../../use-home'

/** A dialog focuses this when it opens, and not its close button. */
const first = (button: HTMLElement | null) =>
  button?.setAttribute('autofocus', '')

/** What you know about it from last time. */
function known(item: Item, house: House) {
  if (item.kind === 'treat') return `${house.petName} licks it out of your hand`
  const verdict = house.learned.find(({ itemId }) => itemId === item.id)
  if (!verdict) return `${house.petName} has not tried it yet`
  if (verdict.verdict === 'loves') return `${house.petName} loves it`
  if (verdict.verdict === 'okay') return `${house.petName} will eat it`
  return item.kind === 'toy'
    ? `${house.petName} prefers the box`
    : `${house.petName} refuses it`
}

/** How much of it you have, or what the pet thinks of it. */
function useWord(house: House) {
  const kitchen: Kitchen = useHome('kitchen', { householdId: house._id }) ?? {}
  return ({ id, item, pack }: Ware) => {
    if (item) return known(item, house)
    if (!isFood(id)) return null
    const have = stockOf(kitchen, id) + (kitchen.bag?.[id] ?? 0)
    return `${pack > 1 ? `Pack of ${pack}. ` : ''}${have || 'None'} at home`
  }
}

/** Off the shelf and in your hand: what it is, before it goes in the basket. */
export function LookSheet({
  ware,
  house,
  basket,
  onTake,
  onClose,
}: {
  ware: Ware
  house: House
  basket: ReadonlyArray<string>
  /** Still says what went wrong when this is closed. */
  onTake: FeatureGame['run']
  onClose: () => void
}) {
  const take = useMutation(api.store.take).withOptimisticUpdate(
    (store, { itemId }) =>
      showInView(store, 'store', (now) => ({
        basket: [...now.basket, itemId],
      })),
  )
  const word = useWord(house)
  const { problem, run } = useAction()
  const inside = basket.filter((id) => id === ware.id).length
  const refused =
    house.learned.find(({ itemId }) => itemId === ware.id)?.verdict === 'no'
  return (
    <Sheet
      title={wareName(ware, house.species)}
      aside={
        <p className="text-xl font-semibold tabular-nums">
          {formatMoney(ware.price)}
        </p>
      }
      className="w-[min(26rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <div className="grid gap-4">
        <div className="h-[min(12rem,28dvh)] rounded-xl bg-muted p-3">
          <ItemPicture itemId={ware.id} />
        </div>
        <div className="grid gap-1">
          <p>{ware.blurb}</p>
          <p className={cn('font-semibold', refused && 'text-destructive')}>
            {word(ware)}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            ref={first}
            className="h-12 text-base"
            onClick={() => {
              const isFull = basket.length >= MAX_BASKET
              void (isFull ? run : onTake)(() => take({ itemId: ware.id }))
              if (isFull) return
              beep()
              onClose()
            }}
          >
            Put in basket
          </Button>
          <Button
            variant="outline"
            className="h-12 text-base"
            onClick={onClose}
          >
            Put it back
          </Button>
        </div>
        <p role="status" className="min-h-5 text-sm font-medium">
          {problem ?? (inside ? `${inside} in the basket already` : '')}
        </p>
      </div>
    </Sheet>
  )
}

/** Everything in the basket. At the till you can pay for it too. */
export function BasketSheet({
  house,
  basket,
  atTill,
  onPaid,
  onClose,
}: {
  house: House
  basket: ReadonlyArray<string>
  atTill: boolean
  onPaid: () => void
  onClose: () => void
}) {
  const putBack = useMutation(api.store.putBack).withOptimisticUpdate(
    (store, { itemId }) =>
      showInView(store, 'store', (now) => ({
        basket: without(now.basket, itemId),
      })),
  )
  const pay = useMutation(api.store.pay)
  const word = useWord(house)
  const { problem, run } = useAction()
  const total = totalOf(basket)
  const left = house.wallet - total
  return (
    <Sheet
      title={atTill ? 'Checkout' : 'Basket'}
      className="w-[min(30rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {basket.length === 0 ? (
        <p className="pb-2">The basket is empty.</p>
      ) : (
        <>
          <ul className="grid gap-2">
            {linesOf(basket).map(({ ware, count }) => {
              const name = wareName(ware, house.species)
              return (
                <li
                  key={ware.id}
                  className="flex items-center gap-3 rounded-xl bg-muted p-2 pr-3"
                >
                  <span className="size-14 shrink-0">
                    <ItemPicture itemId={ware.id} />
                  </span>
                  <span className="mr-auto min-w-0">
                    <span className="block truncate font-medium">
                      {count > 1 && `${count} × `}
                      {name}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {word(ware)}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(ware.price * count)}
                  </span>
                  <Button
                    variant="outline"
                    className="h-9"
                    aria-label={`Put back ${name}`}
                    onClick={() => void run(() => putBack({ itemId: ware.id }))}
                  >
                    Put back
                  </Button>
                </li>
              )
            })}
          </ul>
          <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">
            <dt className="text-lg font-semibold">Total</dt>
            <dd className="text-right text-lg font-semibold">
              {formatMoney(total)}
            </dd>
            <dt>{left < 0 ? 'You are short' : 'Left afterwards'}</dt>
            <dd
              className={cn(
                'text-right',
                left < 0 && 'font-semibold text-destructive',
              )}
            >
              {formatMoney(Math.abs(left))}
            </dd>
          </dl>
          {atTill ? (
            <Button
              ref={first}
              className="mt-4 h-12 w-full text-base"
              onClick={async () => {
                if (!(await run(() => pay({ total })))) return
                till()
                onPaid()
              }}
            >
              Pay {formatMoney(total)}
            </Button>
          ) : (
            <p className="mt-4 text-sm">Pay at till 1.</p>
          )}
        </>
      )}
      <p role="status" className="mt-2 min-h-5 text-sm font-medium">
        {problem}
      </p>
    </Sheet>
  )
}
