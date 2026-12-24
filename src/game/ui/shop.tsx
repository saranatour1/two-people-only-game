import { useMutation } from 'convex/react'
import { useState } from 'react'
import { api } from '../../../convex/_generated/api'
import type { Item } from '../../../convex/lib/catalog'
import { ITEMS, boxesOf, itemName } from '../../../convex/lib/catalog'
import { MAX_BASKET, totalOf, without } from '../../../convex/lib/store'
import type { House } from '../types'
import type { Run } from '../use-action'
import { CheckIcon, CrossIcon, HeartIcon } from './icons'
import { ItemPicture } from './item-picture'
import { Sheet } from './sheet'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

/** What you pick goes in one box, and all of it arrives together. */
export function Shop({
  house,
  run,
  problem,
  onClose,
}: {
  house: House
  run: Run
  problem: string | null
  onClose: () => void
}) {
  const order = useMutation(api.house.order)
  const [box, setBox] = useState<Array<string>>([])
  const isFull = box.length >= MAX_BASKET
  const onTheWay = boxesOf(house.deliveries).length
  const send = async () => {
    if (await run(() => order({ itemIds: box }))) setBox([])
  }
  return (
    <Sheet
      title="Shop"
      aside={
        <p className="text-xl font-semibold tabular-nums">
          {formatMoney(house.wallet)}
        </p>
      }
      className="w-[min(1000px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <ul className="grid grid-cols-3 gap-4 p-1 sm:grid-cols-6">
        {ITEMS.map((item) => {
          const count = box.filter((id) => id === item.id).length
          const name = itemName(item, house.species)
          return (
            <li key={item.id} className="relative">
              <button
                type="button"
                onClick={() => !isFull && setBox([...box, item.id])}
                className="press flex w-full flex-col rounded-2xl bg-white p-2.5 text-left focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
              >
                <span className="relative mx-auto block h-[min(8rem,18dvh)] w-full rounded-xl bg-muted">
                  <ItemPicture itemId={item.id} />
                  <Verdict item={item} house={house} />
                  {count > 0 && (
                    <span className="absolute top-1 left-1 grid h-7 min-w-7 place-items-center rounded-full bg-foreground px-1.5 text-sm font-bold text-background tabular-nums">
                      <span className="sr-only">In the box: </span>
                      {count}
                    </span>
                  )}
                </span>
                <span className="mt-1.5 truncate text-sm">{name}</span>
                <span className="mt-1 text-lg font-bold tabular-nums">
                  {formatMoney(item.price)}
                </span>
              </button>
              {count > 0 && (
                <Button
                  variant="outline"
                  className="absolute right-2 bottom-2 size-8 text-lg"
                  aria-label={`Take out ${name}`}
                  onClick={() => setBox(without(box, item.id))}
                >
                  −
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {/* The shelves scroll. What you picked stays in sight. */}
      <div className="sticky -bottom-5 -mx-5 mt-3 -mb-5 flex min-h-16 items-center gap-4 border-t-4 border-foreground bg-card px-6 py-2.5">
        <p role="status" className="mr-auto text-sm font-medium">
          {problem ??
            (isFull
              ? 'The box is full.'
              : onTheWay
                ? `${onTheWay} ${onTheWay > 1 ? 'boxes' : 'box'} on the way`
                : box.length === 0 && 'Everything you pick comes in one box.')}
        </p>
        {box.length > 0 && (
          <Button className="h-11 px-5 text-base" onClick={() => void send()}>
            Order {box.length} for {formatMoney(totalOf(box))}
          </Button>
        )}
      </div>
    </Sheet>
  )
}

function Verdict({ item, house }: { item: Item; house: House }) {
  const verdict = house.learned.find((one) => one.itemId === item.id)?.verdict
  const box = item.kind === 'toy' && verdict === 'no'
  const [label, Icon] =
    verdict === 'loves'
      ? (['Loves it', HeartIcon] as const)
      : verdict === 'okay'
        ? (['Will eat it', CheckIcon] as const)
        : verdict === 'no'
          ? ([box ? 'Prefers the box' : 'Refuses it', CrossIcon] as const)
          : [null, null]
  if (!Icon) return null
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-card shadow-sm"
    >
      <Icon className="size-4" />
    </span>
  )
}
