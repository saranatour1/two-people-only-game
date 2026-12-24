import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  BREADS,
  WITH_EVERYTHING,
  EXTRA_PRICE,
  FILLINGS,
  SAUCES,
  SHOPS,
  STAMPS_FOR_FREE_ONE,
  idsOf,
  isFree,
  priceOf,
  remarkOnOrder,
} from '../../../../convex/lib/doner'
import type { Order, ShopId } from '../../../../convex/lib/doner'
import { Option } from '../../ui/option'
import { Sheet } from '../../ui/sheet'
import { DonerPicture } from './picture'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

/** What you order, and what they say about it. */
export function Counter({
  shop,
  stamps,
  onOrder,
  onClose,
}: {
  shop: ShopId
  stamps: number
  onOrder: (order: Order) => void
  onClose: () => void
}) {
  const [order, setOrder] = useState(WITH_EVERYTHING)
  const [touched, setTouched] = useState(false)
  const { name, host, hello, extra } = SHOPS[shop]
  const change = (part: Partial<Order>) => {
    setTouched(true)
    setOrder({ ...order, ...part })
  }
  const price = isFree(stamps) ? formatMoney(0) : formatMoney(priceOf(order))
  return (
    <Sheet
      title={name}
      className="w-[min(460px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <form
        className="grid gap-4 text-sm"
        onSubmit={(event) => {
          event.preventDefault()
          onOrder(order)
        }}
      >
        <div className="flex items-center gap-4">
          <DonerPicture order={order} className="size-28 shrink-0" />
          <p aria-live="polite" className="text-base">
            <span className="font-semibold">{host}:</span> “
            {touched ? remarkOnOrder(order) : hello}”
          </p>
        </div>
        <Group title="Bread">
          {idsOf(BREADS).map((id) => (
            <Pick
              key={id}
              type="radio"
              name="bread"
              checked={order.bread === id}
              onChange={() => change({ bread: id })}
            >
              {BREADS[id].name}, {formatMoney(BREADS[id].price)}
            </Pick>
          ))}
        </Group>
        <Group title="Filling">
          {idsOf(FILLINGS).map((id) => (
            <Pick
              key={id}
              type="radio"
              name="filling"
              checked={order.filling === id}
              onChange={() => change({ filling: id })}
            >
              {FILLINGS[id].name}
            </Pick>
          ))}
        </Group>
        <Group title="Sauce">
          {idsOf(SAUCES).map((id) => (
            <Pick
              key={id}
              type="checkbox"
              checked={order.sauces.includes(id)}
              onChange={(on) =>
                change({
                  sauces: on
                    ? [...order.sauces, id]
                    : order.sauces.filter((one) => one !== id),
                })
              }
            >
              {SAUCES[id].name}
            </Pick>
          ))}
        </Group>
        <Group title="On top">
          <Pick
            type="checkbox"
            checked={order.onions}
            onChange={(onions) => change({ onions })}
          >
            Onions
          </Pick>
          <Pick
            type="checkbox"
            checked={order.extra}
            onChange={(extra) => change({ extra })}
          >
            {extra}, +{formatMoney(EXTRA_PRICE)}
          </Pick>
        </Group>
        <Button type="submit" className="h-11 text-base">
          Order, {price}
        </Button>
        <StampCard stamps={stamps} />
      </form>
    </Sheet>
  )
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset>
    <legend className="mb-1.5 font-semibold">{title}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
)

const Pick = ({
  type,
  name,
  checked,
  onChange,
  children,
}: {
  type: 'radio' | 'checkbox'
  name?: string
  checked: boolean
  onChange: (on: boolean) => void
  children: ReactNode
}) => (
  <Option
    type={type}
    name={name}
    checked={checked}
    onChange={(event) => onChange(event.target.checked)}
  >
    {children}
  </Option>
)

const StampCard = ({ stamps }: { stamps: number }) => (
  <p>
    {isFree(stamps)
      ? 'Your stamp card is full, so this one is free.'
      : `${stamps} of ${STAMPS_FOR_FREE_ONE} stamps for a free one`}
  </p>
)
