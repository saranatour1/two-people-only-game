import { cn } from 'cn'
import { SHIFTS } from '../../../../convex/lib/catalog'
import type { House } from '../../types'
import { card } from '../../ui/hud'
import { PhoneIcon } from '../../ui/icons'
import { Key } from '../../ui/key'
import { usePay } from '../family/use-pay'
import { Button } from '~/components/ui/button'
import { formatMinutes, formatMoney } from '~/lib/format'

/** Above the phone while it rings, with everything you need to decide. */
export function CallCard({
  house,
  shiftId,
  onAnswer,
  onIgnore,
  onFewer,
}: {
  house: House
  shiftId: string
  onAnswer: () => void
  onIgnore: () => void
  /** Opens the setting for how often they may call. */
  onFewer: () => void
}) {
  const payOf = usePay(house)
  const shift = SHIFTS.find(({ id }) => id === shiftId)
  return (
    <section
      role="alert"
      aria-label="The boss is calling"
      className={cn(card, 'grid w-80 gap-3.5 p-4')}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-destructive text-white shadow-md">
          <PhoneIcon className="size-6" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg leading-tight font-black">
            The boss is calling
          </h2>
          {shift && (
            <p className="text-sm">
              {shift.name}, {formatMinutes(shift.durationMs)},{' '}
              {formatMoney(payOf(shift.pay))}
            </p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button className="h-11 gap-2.5 text-base" onClick={onAnswer}>
          <Key>P</Key>
          Answer
        </Button>
        <Button variant="outline" className="h-11 text-base" onClick={onIgnore}>
          Let it ring
        </Button>
      </div>
      <Button variant="ghost" className="-my-1.5 h-9" onClick={onFewer}>
        Fewer calls
      </Button>
    </section>
  )
}
