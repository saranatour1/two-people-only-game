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
import { Tile, Tiles } from './tiles'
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
      <Tiles className="grid grid-cols-3 gap-4 p-1 sm:grid-cols-6">
        {ITEMS.map((item) => {
          const count = box.filter((id) => id === item.id).length
          const name = itemName(item, house.species)
          return (
            <li key={item.id} className="relative">
              <Tile
                value={item.id}
                onClick={() => !isFull && setBox([...box, item.id])}
                className="group press flex h-full w-full scroll-mt-4 scroll-mb-20 flex-col rounded-2xl bg-white p-2.5 text-left focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
              >
                <span className="relative mx-auto block h-[min(8rem,18dvh)] w-full rounded-xl bg-muted pressed">
                  <span className="absolute inset-0 block transition-transform duration-150 ease-out group-hover:-translate-y-1 group-active:translate-y-0 motion-reduce:transition-none">
                    <ItemPicture itemId={item.id} />
                  </span>
                  <Verdict item={item} house={house} />
                  {count > 0 && (
                    <span
                      // Drops in again with every one you add.
                      key={count}
                      className="ball drops-in absolute top-1 left-1 grid size-8 place-items-center text-sm font-black text-accent-foreground tabular-nums"
                    >
                      <span className="sr-only">In the box: </span>
                      {count}
                    </span>
                  )}
                </span>
                <span className="mt-2 mb-auto line-clamp-2 text-sm leading-tight">
                  {name}
                </span>
                <span className="mt-1 text-lg font-bold tabular-nums">
                  {formatMoney(item.price)}
                </span>
              </Tile>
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
      </Tiles>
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
