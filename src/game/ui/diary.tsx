import { usePaginatedQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import type { ReactNode } from 'react'
import { api } from '../../../convex/_generated/api'
import { MILESTONES } from '../../../convex/lib/milestones'
import {
  Cutout,
  DieCut,
  Sticker,
  tiltOf,
} from '../features/milestones/stickers'
import { pictureOf } from './diary-stickers'
import { Fetching } from './paws'
import { Sheet } from './sheet'
import { Button } from '~/components/ui/button'
import { formatDay, formatSignedMoney } from '~/lib/format'

type Entry = FunctionReturnType<
  typeof api.households.diaryPages
>['page'][number]
const PAGE = 40

type Bit = { picture: ReactNode; entries: Array<Entry> }

const milestoneIn = ({ text }: Entry) =>
  MILESTONES.find(({ name }) => text === `Milestone: ${name}`)

function inDays(events: ReadonlyArray<Entry>) {
  const days = new Map<string, Array<Bit>>()
  for (const event of events) {
    const day = formatDay(event._creationTime)
    const bits = days.get(day) ?? []
    days.set(day, bits)
    const picture = pictureOf(event.kind)
    const last = bits.at(-1)
    if (last && last.picture === picture && !milestoneIn(event))
      last.entries.push(event)
    else bits.push({ picture, entries: [event] })
  }
  return [...days]
}

const Money = ({ euros }: { euros?: number }) =>
  euros ? (
    <p className="font-semibold tabular-nums">{formatSignedMoney(euros)}</p>
  ) : null

export function DiaryPages({ events }: { events: ReadonlyArray<Entry> }) {
  return (
    <div className="grid grid-cols-1 gap-8">
      <DieCut />
      {inDays(events).map(([day, bits]) => (
        <section key={day}>
          <h3 className="mb-3 text-lg font-black">{day}</h3>
          <ol className="grid gap-4 text-sm">
            {bits.map(({ picture, entries }, index) => {
              const [first] = entries
              const milestone = milestoneIn(first)
              if (milestone)
                return (
                  <li
                    key={first._id}
                    className="flex items-center gap-4 rounded-2xl bg-accent py-3 pr-4 pl-3 text-accent-foreground"
                  >
                    <div
                      className="size-22 shrink-0"
                      style={{ rotate: tiltOf(index) }}
                    >
                      <Sticker id={milestone.id} />
                    </div>
                    <p className="min-w-0 flex-1 text-lg leading-tight font-black text-balance">
                      {milestone.name}
                    </p>
                    <Money euros={first.money} />
                  </li>
                )
              return (
                <li key={first._id} className="flex gap-3.5">
                  <div
                    className="size-12 shrink-0"
                    style={{ rotate: tiltOf(index) }}
                  >
                    <Cutout>{picture}</Cutout>
                  </div>
                  <ul className="grid min-w-0 flex-1 content-center gap-2">
                    {entries.map(({ _id, text, money }) => (
                      <li key={_id} className="flex gap-3">
                        <p className="min-w-0 flex-1 break-words">{text}</p>
                        <Money euros={money} />
                      </li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}

export function Diary({ onClose }: { onClose: () => void }) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.households.diaryPages,
    {},
    { initialNumItems: PAGE },
  )
  return (
    <Sheet
      title="Diary"
      className="mr-4 h-[calc(100dvh-2rem)] w-[min(440px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {status === 'LoadingFirstPage' ? (
        <Fetching className="py-12" />
      ) : (
        <DiaryPages events={results} />
      )}
      {status === 'CanLoadMore' && (
        <Button
          variant="outline"
          className="mt-8 w-full"
          onClick={() => loadMore(PAGE)}
        >
          Show older entries
        </Button>
      )}
    </Sheet>
  )
}
