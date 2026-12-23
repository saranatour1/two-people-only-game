import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Sheet } from './sheet'
import { formatCount, formatSignedMoney, formatStamp } from '~/lib/format'

export function Diary({
  species,
  onClose,
}: {
  species: string
  onClose: () => void
}) {
  const events = useQuery(api.households.diary)
  const world = useQuery(api.stats.world)
  return (
    <Sheet
      title="Diary"
      className="mr-4 h-[calc(100dvh-2rem)] w-[min(400px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {world && (
        <p className="mb-4 rounded-xl bg-accent px-4 py-3 text-sm text-accent-foreground">
          Number {formatCount(world.rank)} of {formatCount(world.houses)} for
          money wasted on a {species}.
        </p>
      )}
      <ol className="grid gap-3">
        {events?.map((event) => (
          <li
            key={event._id}
            className="grid grid-cols-[1fr_auto] gap-x-3 text-sm"
          >
            <p className="min-w-0 break-words">{event.text}</p>
            {event.money ? (
              <p className="font-semibold tabular-nums">
                {formatSignedMoney(event.money)}
              </p>
            ) : null}
            <time className="col-start-1 text-xs text-muted-foreground">
              {formatStamp(event._creationTime)}
            </time>
          </li>
        ))}
      </ol>
    </Sheet>
  )
}
