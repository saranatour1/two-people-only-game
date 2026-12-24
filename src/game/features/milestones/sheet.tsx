import { cn } from 'cn'
import { isHere } from '../../../../convex/lib/arrivals'
import { MILESTONES } from '../../../../convex/lib/milestones'
import { MedalIcon } from '../../ui/icons'
import { Sheet } from '../../ui/sheet'
import { formatMoney } from '~/lib/format'

const GROUPS = [...new Set(MILESTONES.map(({ group }) => group))]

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
  return (
    <Sheet
      title="Milestones"
      className="w-[min(46rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <div className="grid gap-5">
        {GROUPS.map((group) => (
          <section key={group}>
            <h3 className="mb-2 font-black">{group}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {MILESTONES.filter((one) => one.group === group).map(
                ({ id, name, how, secret, needs, reward }) => {
                  const isReached = Object.hasOwn(reached, id)
                  const hidden = secret && !isReached
                  const isLater = !isReached && needs && !isHere(arrived, needs)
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
                          isReached
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-secondary text-muted-foreground',
                        )}
                      >
                        <MedalIcon className="size-6" />
                      </span>
                      <div className="mr-auto min-w-0">
                        <p className="font-semibold">
                          {hidden ? 'A secret' : name}
                        </p>
                        {!hidden && (
                          <p className="text-sm">
                            {isLater ? 'Comes on a later evening' : how}
                          </p>
                        )}
                      </div>
                      <p
                        className={cn(
                          'text-sm whitespace-nowrap tabular-nums',
                          isReached && 'sr-only',
                        )}
                      >
                        {isReached ? 'Reached' : formatMoney(reward)}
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
