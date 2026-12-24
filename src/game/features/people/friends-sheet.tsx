import { cn } from 'cn'
import { LEVELS, levelOf } from '../../../../convex/lib/people'
import type { Known } from '../../../../convex/lib/people'
import type { Look } from '../../../../convex/lib/look'
import { Face } from '../../ui/face'
import { HeartIcon } from '../../ui/icons'
import { Sheet } from '../../ui/sheet'
import { capital } from '~/lib/format'

type Friend = {
  id: string
  name: string
  look: Look
  where: string
  known: Known
}

const MOST_HEARTS = Math.max(...LEVELS.map(({ hearts }) => hearts))

/** How well everybody in town knows you, and what that is good for. */
export function FriendsSheet({
  folk,
  hasFavours,
  onClose,
}: {
  folk: ReadonlyArray<Friend>
  hasFavours: boolean
  onClose: () => void
}) {
  return (
    <Sheet
      title="Friends"
      className="w-[min(30rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <p>
        Say moin to get to know people.{' '}
        {hasFavours
          ? 'After that, only favours bring you closer.'
          : 'Later they will ask you for favours, which bring you closer.'}
      </p>
      <ul className="mt-4 grid gap-2">
        {[...folk]
          .sort((one, other) => other.known.likes - one.known.likes)
          .map(({ id, name, look, where, known }) => {
            const level = levelOf(known)
            return (
              <li
                key={id}
                className="flex items-center gap-3 rounded-xl bg-muted px-3 py-2"
              >
                <Face look={look} className="size-11 shrink-0" />
                <div className="mr-auto min-w-0">
                  <p className="font-semibold">{name}</p>
                  <p className="text-sm">{capital(where)}</p>
                </div>
                <div className="grid shrink-0 justify-items-end gap-1">
                  <p className="text-sm font-semibold">{level.name}</p>
                  <Hearts count={level.hearts} />
                </div>
              </li>
            )
          })}
      </ul>
      <h3 className="mt-5 mb-2 font-black">What friends do for you</h3>
      <ul className="grid gap-2.5 text-sm">
        {LEVELS.filter(({ brings }) => brings).map(
          ({ id, name, hearts, brings }) => (
            <li key={id} className="flex items-start gap-3">
              <Hearts count={hearts} />
              <p>
                <span className="font-semibold">{name}.</span> {brings}
              </p>
            </li>
          ),
        )}
      </ul>
    </Sheet>
  )
}

/** The level is written beside it, so this is only a picture of it. */
const Hearts = ({ count }: { count: number }) => (
  <span className="flex shrink-0 gap-0.5" aria-hidden="true">
    {Array.from({ length: MOST_HEARTS }, (_, index) => (
      <HeartIcon
        key={index}
        className={cn('size-4.5', index >= count && 'opacity-20 grayscale')}
      />
    ))}
  </span>
)
