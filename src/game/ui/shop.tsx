import { useMutation } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import type { Item } from '../../../convex/lib/catalog'
import { ITEMS, itemName } from '../../../convex/lib/catalog'
import type { House } from '../types'
import type { Run } from '../use-action'
import { CheckIcon, CrossIcon, HeartIcon } from './icons'
import { ItemPicture } from './item-picture'
import { Sheet } from './sheet'
import { formatMoney } from '~/lib/format'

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
  const onTheWay = house.deliveries.length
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
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {ITEMS.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => void run(() => order({ itemId: item.id }))}
              className="flex w-full flex-col rounded-xl bg-muted p-2.5 text-left hover:bg-secondary focus-visible:outline-3 focus-visible:outline-ring active:translate-y-px"
            >
              <span className="relative mx-auto block h-[min(8rem,18dvh)] w-full">
                <ItemPicture itemId={item.id} />
                <Verdict item={item} house={house} />
              </span>
              <span className="mt-1.5 truncate text-sm">
                {itemName(item, house.species)}
              </span>
              <span className="text-lg font-semibold tabular-nums">
                {formatMoney(item.price)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-3 min-h-6 text-sm font-medium">
        {problem ?? (onTheWay ? `${onTheWay} on the way` : '')}
      </p>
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
          : (['Not tried yet', null] as const)
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="absolute top-0 right-0 grid size-7 place-items-center rounded-full bg-card text-sm font-semibold shadow-sm"
    >
      {Icon ? <Icon className="size-4" /> : '?'}
    </span>
  )
}
