import { useMutation } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import { duty } from '../../../../convex/lib/settle'
import { HABITS } from '../../../../convex/lib/sleepwalk'
import type { Habits } from '../../../../convex/lib/sleepwalk'
import type { House } from '../../types'
import { Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import { JOB_ICONS } from '../settle/icons'
import { Button } from '~/components/ui/button'
import { capital, formatMoney } from '~/lib/format'

/** What you can learn to do in your sleep. */
export function Sleepwalking({
  house,
  habits,
  onClose,
}: {
  house: House
  habits: Habits
  onClose: () => void
}) {
  const buy = useMutation(api.sleepwalk.buy)
  const turn = useMutation(api.sleepwalk.turn)
  const { problem, run } = useAction()
  return (
    <Sheet
      title="Sleepwalking"
      aside={
        <p className="text-xl font-semibold tabular-nums">
          {formatMoney(house.wallet)}
        </p>
      }
      className="w-[min(34rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <p className="mb-4 text-sm">
        Buy a chore once, and you get up and do it every time you sleep. It goes
        wrong now and then.
      </p>
      <ul className="grid gap-2">
        {HABITS.map(({ id, price, does }) => {
          const JobIcon = JOB_ICONS[id]
          const name = capital(duty(id, house.petName))
          const on = habits[id]
          return (
            <li
              key={id}
              className="flex items-center gap-4 rounded-xl bg-muted px-4 py-3"
            >
              <JobIcon className="size-6 shrink-0" />
              <div className="mr-auto min-w-0 flex-1">
                <p className="font-semibold break-words">{name}</p>
                <p className="text-sm break-words">{does(house.petName)}</p>
              </div>
              {on === undefined ? (
                <Button
                  className="h-10 tabular-nums"
                  aria-label={`${name}, buy for ${formatMoney(price)}`}
                  onClick={() => void run(() => buy({ habit: id }))}
                >
                  {formatMoney(price)}
                </Button>
              ) : (
                <Button
                  role="switch"
                  aria-checked={on}
                  aria-label={name}
                  variant={on ? 'default' : 'outline'}
                  className="h-10 w-16"
                  onClick={() => void run(() => turn({ habit: id, on: !on }))}
                >
                  {on ? 'On' : 'Off'}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <p role="status" className="mt-3 text-sm font-medium empty:hidden">
        {problem}
      </p>
    </Sheet>
  )
}
