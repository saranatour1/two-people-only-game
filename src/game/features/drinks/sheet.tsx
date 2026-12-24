import { DRINKS, DRINK_IDS, MENU, PUB } from '../../../../convex/lib/drinks'
import type { DrinkId } from '../../../../convex/lib/drinks'
import { Sheet } from '../../ui/sheet'
import { DrinkPicture } from './picture'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

/** What they have, and what the host says about you. */
export function Bar({
  enough,
  onOrder,
  onClose,
}: {
  enough: boolean
  onOrder: (drink: DrinkId) => void
  onClose: () => void
}) {
  return (
    <Sheet
      title={PUB.name}
      className="w-[min(28rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <p className="mb-4">
        <span className="font-semibold">{PUB.host}:</span> “
        {enough ? PUB.enough : PUB.hello}”
      </p>
      {enough ? (
        <Button className="h-12 w-full text-base" onClick={onClose}>
          Go for a walk
        </Button>
      ) : (
        <ul className="grid gap-2">
          {DRINK_IDS.map((id) => (
            <li
              key={id}
              className="flex items-center gap-3 rounded-xl bg-muted p-2 pr-3"
            >
              <span className="size-14 shrink-0">
                <DrinkPicture id={id} />
              </span>
              <span className="mr-auto min-w-0">
                <span className="block font-medium">{DRINKS[id].name}</span>
                <span className="block text-sm text-muted-foreground">
                  {MENU[id].blurb}
                </span>
              </span>
              <Button
                className="h-10"
                aria-label={`Drink a ${DRINKS[id].name.toLowerCase()} for ${formatMoney(MENU[id].price)}`}
                onClick={() => onOrder(id)}
              >
                Drink, {formatMoney(MENU[id].price)}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}
