import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Fetching } from './paws'
import { Sheet } from './sheet'
import { formatCount, formatDay, formatSignedMoney } from '~/lib/format'

export function Diary({
  species,
  onClose,
}: {
  species: string
  onClose: () => void
}) {
  const events = useQuery(api.households.diary)
  const world = useQuery(api.stats.world)
  const days = new Map<string, NonNullable<typeof events>>()
  for (const event of events ?? []) {
    const day = formatDay(event._creationTime)
    days.set(day, [...(days.get(day) ?? []), event])
  }
  return (
    <Sheet
      title="Diary"
      className="mr-4 h-[calc(100dvh-2rem)] w-[min(400px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {world && (
        <p className="mb-5 text-sm">
          Number {formatCount(world.rank)} of {formatCount(world.houses)} for
          money wasted on a {species}.
        </p>
      )}
      {!events && <Fetching className="py-12" />}
      <div className="grid gap-6">
        {[...days].map(([day, list]) => (
          <section key={day}>
            <h3 className="mb-2 font-black">{day}</h3>
            <ol className="grid gap-2.5 text-sm">
              {list.map((event) => (
                <li key={event._id} className="flex gap-3">
                  <p className="min-w-0 flex-1 break-words">{event.text}</p>
                  {event.money ? (
                    <p className="font-semibold tabular-nums">
                      {formatSignedMoney(event.money)}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </Sheet>
  )
}
