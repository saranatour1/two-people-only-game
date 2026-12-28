import type { ReactNode } from 'react'
import {
  TRASH_FOR_CLEANER_RIVER,
  FISH_IDS,
  JUNK_IDS,
  STRAY_IDS,
  TACKLE,
  TACKLE_IDS,
  TASKS,
  TASK_IDS,
  UNLOCK_IDS,
  WATERS,
  bitesWellAt,
  kindOf,
  missingFor,
  outsideAt,
  payFor,
} from '../../../../convex/lib/fishing'
import type { Season, Sky } from '../../../../convex/lib/weather'
import type {
  CatchId,
  Fishing,
  TackleId,
  TaskId,
  UnlockId,
  Water,
} from '../../../../convex/lib/fishing'
import { Bar } from '../../ui/bar'
import { BarButton } from '../../ui/bar-button'
import { Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import { useNow } from '../../use-now'
import { CatchPicture } from './picture'
import { formatLong, verdictOn } from './words'
import { formatCount } from '~/lib/format'

export function Book({
  petName,
  fishing,
  wallet,
  trash,
  licence,
  onBuy,
  nameOf,
  onClose,
}: {
  petName: string
  fishing: Fishing
  wallet: number
  trash: number
  licence: ReactNode
  onBuy: (id: TackleId) => Promise<unknown>
  nameOf: (id: string) => string
  onClose: () => void
}) {
  const { book = {}, tackle = [], tasks = [] } = fishing
  return (
    <Sheet
      title="Fish"
      className="w-[min(52rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <Tasks fishing={fishing} done={tasks} />
      {licence}
      <section className="mb-6">
        <h3 className="mb-2 text-lg font-black">Tackle</h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {TACKLE_IDS.filter((id) => TACKLE[id].price !== null).map((id) => (
            <Tackle
              key={id}
              {...{ id, wallet }}
              isYours={tackle.includes(id)}
              onBuy={() => onBuy(id)}
            />
          ))}
        </ul>
      </section>
      <section className="mb-6">
        <h3 className="mb-2 text-lg font-black">Unlock by fishing</h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {UNLOCK_IDS.map((id) => (
            <Unlock key={id} {...{ id, fishing }} />
          ))}
        </ul>
      </section>
      <River trash={trash} />
      <Outside />
      <h3 className="mb-2 text-lg font-black">Fish</h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
        {FISH_IDS.filter((id) => !kindOf(id).stray).map((id) => (
          <Page key={id} {...{ id, petName, nameOf, tackle }} page={book[id]} />
        ))}
      </ul>
      <h3 className="mt-6 mb-2 text-lg font-black">Not from around here</h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
        {STRAY_IDS.map((id) => (
          <Page key={id} {...{ id, petName, nameOf, tackle }} page={book[id]} />
        ))}
      </ul>
      <h3 className="mt-6 mb-2 text-lg font-black">Trash</h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
        {JUNK_IDS.map((id) => (
          <Page key={id} {...{ id, petName, nameOf, tackle }} page={book[id]} />
        ))}
      </ul>
    </Sheet>
  )
}

function Tackle({
  id,
  isYours,
  wallet,
  onBuy,
}: {
  id: TackleId
  isYours: boolean
  wallet: number
  onBuy: () => Promise<unknown>
}) {
  const { name, price, says } = TACKLE[id]
  const { problem, run } = useAction()
  const isDear = price !== null && wallet < price
  return (
    <li className="flex items-center gap-3 rounded-xl bg-muted px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <h4 className="text-base leading-tight font-black">{name}</h4>
        {!problem && <p className="mt-0.5 text-sm leading-snug">{says}</p>}
        <p
          role="status"
          className="mt-0.5 text-sm leading-snug font-bold empty:sr-only"
        >
          {problem}
        </p>
      </div>
      {isYours ? (
        <p className="text-sm font-bold">Yours</p>
      ) : (
        <BarButton strong={!isDear} onClick={() => void run(onBuy)}>
          Buy, €{price}
        </BarButton>
      )}
    </li>
  )
}

function Unlock({ id, fishing }: { id: UnlockId; fishing: Fishing }) {
  const { name, says } = TACKLE[id]
  const isYours = fishing.tackle?.includes(id)
  const { count, of, share } = missingFor(id, fishing)
  return (
    <li className="rounded-xl bg-muted px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-base leading-tight font-black">{name}</h4>
        {isYours && <p className="text-sm font-bold">Yours</p>}
      </div>
      <p className="mt-0.5 text-sm leading-snug">{says}</p>
      {!isYours && (
        <>
          <Bar share={share} className="mt-2.5" />
          <p className="mt-1.5 text-sm font-bold">
            {count
              ? `${formatCount(count)} ${of}`
              : 'Yours with your next catch'}
          </p>
        </>
      )}
    </li>
  )
}

const TASKS_SHOWN = 3

function Tasks({
  fishing,
  done,
}: {
  fishing: Fishing
  done: ReadonlyArray<string>
}) {
  const open = TASK_IDS.filter((id) => !done.includes(id))
  const finished = TASK_IDS.filter((id) => done.includes(id))
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-lg font-black">Tasks</h3>
      {open.length === 0 && (
        <p className="mb-3 rounded-xl bg-accent px-3.5 py-3 text-base font-bold">
          You two have done everything. There are still records to break.
        </p>
      )}
      <ul className="grid gap-3">
        {open.slice(0, TASKS_SHOWN).map((id) => (
          <Task key={id} id={id} fishing={fishing} />
        ))}
      </ul>
      {(finished.length > 0 || open.length > TASKS_SHOWN) && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold hover:underline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ring">
            All tasks
          </summary>
          <ul className="mt-2 grid gap-1.5">
            {TASK_IDS.map((id) => (
              <li
                key={id}
                className="flex justify-between gap-3 rounded-lg bg-muted px-3.5 py-2 text-sm"
              >
                <span>
                  <span className="font-semibold">{TASKS[id].name}.</span>{' '}
                  {TASKS[id].says}
                </span>
                <span className="font-bold">
                  {done.includes(id) ? 'Done' : `€${TASKS[id].pays}`}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function Task({ id, fishing }: { id: TaskId; fishing: Fishing }) {
  const { name, says, pays, needs, has } = TASKS[id]
  const count = Math.min(needs, has(fishing))
  return (
    <li className="rounded-xl bg-muted px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-base leading-tight font-black">{name}</h4>
        <p className="text-sm font-bold">€{pays}</p>
      </div>
      <p className="mt-0.5 text-sm leading-snug">
        {count < needs
          ? says
          : 'You have this one. It pays with your next catch.'}
      </p>
      {needs > 1 && (
        <div className="mt-2 flex items-center gap-3">
          <Bar share={count / needs} className="flex-1" />
          <p className="text-sm font-bold tabular-nums">
            {formatCount(count)} of {formatCount(needs)}
          </p>
        </div>
      )}
    </li>
  )
}

function River({ trash }: { trash: number }) {
  const next = TRASH_FOR_CLEANER_RIVER.find(({ at }) => at > trash)
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-lg font-black">The river</h3>
      <div className="rounded-xl bg-muted px-3.5 py-3">
        <p className="text-sm leading-snug">
          {next
            ? `${formatCount(trash)} of ${formatCount(next.at)} pieces of trash are out. After that the town pays you €${next.pays}, and more salmon come up.`
            : 'It has not been this clean in years, and the salmon know it.'}
        </p>
        {next && <Bar share={trash / next.at} className="mt-2.5" />}
      </div>
    </section>
  )
}

const TIMES: Record<Season | Sky, string> = {
  spring: 'in spring',
  summer: 'in summer',
  autumn: 'in autumn',
  winter: 'in winter',
  clear: 'under a clear sky',
  clouds: 'under clouds',
  rain: 'in the rain',
  snow: 'when it snows',
}

function Outside() {
  const { season, sky } = outsideAt(useNow())
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-lg font-black">Season and weather</h3>
      <ul className="grid gap-3 sm:grid-cols-2">
        {[season, sky].map(({ name, says }) => (
          <li key={name} className="rounded-xl bg-muted px-3.5 py-3">
            <h4 className="text-base leading-tight font-black">{name}</h4>
            <p className="mt-0.5 text-sm leading-snug">{says}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Page({
  id,
  page,
  petName,
  tackle,
  nameOf,
}: {
  id: CatchId
  page: NonNullable<Fishing['book']>[string] | undefined
  petName: string
  tackle: ReadonlyArray<TackleId>
  nameOf: (id: string) => string
}) {
  const { name, german, junk } = kindOf(id)
  return (
    <li className="grid grid-cols-[minmax(0,1fr)] content-start rounded-xl bg-muted p-2.5">
      <CatchPicture
        id={id}
        isUnknown={!page}
        className="mb-2 w-full rounded-lg bg-white p-1.5"
      />
      {page ? (
        <>
          <h3 className="text-base leading-tight font-black">{name}</h3>
          <p lang="de" className="text-sm hyphens-auto">
            {german}
          </p>
          {!junk && (
            <p className="mt-1 text-sm font-semibold">
              {formatLong(page.cm)}, {nameOf(page.by)}
            </p>
          )}
          {junk && (
            <p className="mt-1 text-sm font-semibold">
              {id === 'box' ? 'For your pet, or ' : ''}€{payFor(id, tackle)}
            </p>
          )}
          {page.pet && (
            <p className="text-sm">{verdictOn(petName, page.pet)}</p>
          )}
        </>
      ) : (
        <>
          <h3 className="text-base leading-tight font-black">Not yet</h3>
          {!junk && <p className="text-sm">{clueOf(id)}</p>}
        </>
      )}
      <BitesWell id={id} />
    </li>
  )
}

const BitesWell = ({ id }: { id: CatchId }) =>
  bitesWellAt(id, useNow()) && (
    <p className="mt-1 text-sm font-bold">Bites well now</p>
  )

function clueOf(id: CatchId) {
  const { home, season, sky, night, deep, salmon, old } = kindOf(id)
  if (old) return 'Bites once every other task is done.'
  const times = [season, sky].flatMap((time) => (time ? [TIMES[time]] : []))
  const best = times.length ? ` Best ${times.join(' and ')}.` : ''
  if (home === 'pond') return `Bites where you may not fish.${best}`
  const water = WATERS.find((one) => one.id === home)?.name
  const isInPark = WATERS.some((one: Water) => one.like === home)
  const clues = [
    night && 'at night',
    deep && 'far out',
    water &&
      `${water.replace('Böhme, ', '')}${home && isInPark ? ' or in the Heide Park' : ''}`,
    salmon && 'in a clean river',
  ].filter(Boolean)
  return `Bites ${clues.join(', ') || 'anywhere'}.${best}`
}
