import { cn } from 'cn'
import { isHere } from '../../../../convex/lib/arrivals'
import { MILESTONES } from '../../../../convex/lib/milestones'
import { MedalIcon } from '../../ui/icons'
import { Sheet } from '../../ui/sheet'
import { formatMoney } from '~/lib/format'

const GROUPS = [...new Set(MILESTONES.map(({ group }) => group))]
const day = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function MilestoneSheet({
  reached,
  arrived,
  fresh,
  onClose,
}: {
  reached: Readonly<Record<string, number>>
  /** What the evenings have brought so far. See lib/arrivals.ts. */
  arrived: ReadonlyArray<string>
  /** The ones you have not seen yet. */
  fresh: ReadonlyArray<string>
  onClose: () => void
}) {
  const count = MILESTONES.filter(({ id }) => Object.hasOwn(reached, id)).length
  return (
    <Sheet
      title="Milestones"
      aside={
        <p className="text-xl font-semibold tabular-nums">
          {count} of {MILESTONES.length}
        </p>
      }
      className="w-[min(46rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <div className="grid gap-5">
        {GROUPS.map((group) => (
          <section key={group}>
            <h3 className="mb-2 font-semibold">{group}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {MILESTONES.filter((one) => one.group === group).map(
                ({ id, name, how, secret, needs, reward }) => {
                  const at = Object.hasOwn(reached, id) ? reached[id] : null
                  const hidden = secret && at === null
                  const isLater =
                    at === null && needs && !isHere(arrived, needs)
                  return (
                    <li
                      key={id}
                      className={cn(
                        'flex items-center gap-3 rounded-xl bg-muted px-3 py-2.5',
                        fresh.includes(id) &&
                          'bg-accent text-accent-foreground',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-11 shrink-0 place-items-center rounded-full',
                          at === null
                            ? 'border-2 border-dashed border-current opacity-40'
                            : 'bg-primary text-primary-foreground',
                        )}
                      >
                        <MedalIcon className="size-6" />
                      </span>
                      <div className="mr-auto min-w-0">
                        <p className="font-semibold">
                          {hidden ? 'A secret' : name}
                        </p>
                        <p className="text-sm">
                          {hidden
                            ? 'You will know when it happens'
                            : isLater
                              ? 'Not yet. Every evening brings something new'
                              : how}
                        </p>
                      </div>
                      <p className="text-right text-sm whitespace-nowrap tabular-nums">
                        {at === null ? formatMoney(reward) : day.format(at)}
                      </p>
                    </li>
                  )
                },
              )}
            </ul>
          </section>
        ))}
      </div>
    </Sheet>
  )
}
