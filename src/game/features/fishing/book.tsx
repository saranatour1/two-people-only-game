import type { ReactNode } from 'react'
import {
  CLEANER,
  FISH_IDS,
  JUNK_IDS,
  TACKLE,
  TACKLE_IDS,
  TASKS,
  TASK_IDS,
  WATERS,
  kindOf,
} from '../../../../convex/lib/fishing'
import type {
  CatchId,
  Fishing,
  TackleId,
  TaskId,
} from '../../../../convex/lib/fishing'
import { BarButton } from '../../ui/bar-button'
import { Sheet } from '../../ui/sheet'
import { CatchPicture } from './picture'
import { formatLong, verdictOn } from './words'
import { formatCount } from '~/lib/format'

/** Everything that swims in the Böhme, and who caught the longest of each. */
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
  /** How much of it you two have pulled out so far. */
  trash: number
  /** What it says about yours, and about your partner's. */
  licence: ReactNode
  onBuy: (id: TackleId) => void
  nameOf: (id: string) => string
  onClose: () => void
}) {
  const { book = {}, tackle = [], tasks = [] } = fishing
  const found = FISH_IDS.filter((id) => book[id]).length
  return (
    <Sheet
      title="Fish"
      aside={
        <p className="text-base font-bold tabular-nums">
          {formatCount(found)} of {formatCount(FISH_IDS.length)}
        </p>
      }
      className="w-[min(52rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <Tasks fishing={fishing} done={tasks} />
      {licence}
      <section className="mb-6">
        <h3 className="mb-2 text-lg font-black">Tackle</h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {TACKLE_IDS.filter(
            (id) => TACKLE[id].price !== null || tackle.includes(id),
          ).map((id) => (
            <Tackle
              key={id}
              {...{ id, wallet }}
              isYours={tackle.includes(id)}
              onBuy={() => onBuy(id)}
            />
          ))}
        </ul>
      </section>
      <River trash={trash} />
      <h3 className="mb-2 text-lg font-black">Fish</h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
        {FISH_IDS.map((id) => (
          <Page key={id} {...{ id, petName, nameOf }} page={book[id]} />
        ))}
      </ul>
      <h3 className="mt-6 mb-2 text-lg font-black">Trash</h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
        {JUNK_IDS.map((id) => (
          <Page key={id} {...{ id, petName, nameOf }} page={book[id]} />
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
  onBuy: () => void
}) {
  const { name, price, says } = TACKLE[id]
  const isDear = price !== null && wallet < price
  return (
    <li className="flex items-center gap-3 rounded-xl bg-muted px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <h4 className="text-base leading-tight font-black">{name}</h4>
        <p className="mt-0.5 text-sm leading-snug">{says}</p>
        {!isYours && isDear && (
          <p className="mt-0.5 text-sm font-semibold">
            You are €{price - wallet} short.
          </p>
        )}
      </div>
      {isYours ? (
        <p className="text-sm font-bold">Yours</p>
      ) : (
        <BarButton strong={!isDear} onClick={onBuy}>
          Buy, €{price}
        </BarButton>
      )}
    </li>
  )
}

/** How many of the next tasks are shown before you ask for the rest. */
const NEXT = 3

/** What to do next, and how far you two are with it. */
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
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-black">Tasks</h3>
        <p className="text-sm font-bold tabular-nums">
          {formatCount(finished.length)} of {formatCount(TASK_IDS.length)} done
        </p>
      </div>
      {open.length === 0 && (
        <p className="mb-3 rounded-xl bg-accent px-3.5 py-3 text-base font-bold">
          You two are done with the Böhme. It is not done with you: there are
          still records to break.
        </p>
      )}
      <ul className="grid gap-3">
        {open.slice(0, NEXT).map((id) => (
          <Task key={id} id={id} fishing={fishing} />
        ))}
      </ul>
      {(finished.length > 0 || open.length > NEXT) && (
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
          <div
            aria-hidden="true"
            className="h-4 flex-1 overflow-hidden rounded-full border-3 border-foreground bg-white"
          >
            <div
              style={{ transform: `scaleX(${count / needs})` }}
              className="size-full origin-left bg-leaf"
            />
          </div>
          <p className="text-sm font-bold tabular-nums">
            {formatCount(count)} of {formatCount(needs)}
          </p>
        </div>
      )}
    </li>
  )
}

/** How far you two are with cleaning up. */
function River({ trash }: { trash: number }) {
  const next = CLEANER.find(({ at }) => at > trash)
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-lg font-black">The river</h3>
      <div className="rounded-xl bg-muted px-3.5 py-3">
        <p className="text-sm leading-snug">
          {next
            ? `You two pulled ${formatCount(trash)} of ${formatCount(next.at)} pieces of trash out of the Böhme. After that the town pays you €${next.pays}, and more salmon come up.`
            : `You two pulled ${formatCount(trash)} pieces of trash out of the Böhme. It has not been this clean in years, and the salmon know it.`}
        </p>
        <div
          aria-hidden="true"
          className="mt-2.5 h-4 overflow-hidden rounded-full border-3 border-foreground bg-white"
        >
          <div
            style={{ transform: `scaleX(${next ? trash / next.at : 1})` }}
            className="size-full origin-left bg-leaf"
          />
        </div>
      </div>
    </section>
  )
}

function Page({
  id,
  page,
  petName,
  nameOf,
}: {
  id: CatchId
  page: NonNullable<Fishing['book']>[string] | undefined
  petName: string
  nameOf: (id: string) => string
}) {
  const { name, german, junk, pays, pace } = kindOf(id)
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
              {id === 'box' ? 'For your pet, or ' : ''}€{pays}
            </p>
          )}
          <p className="text-sm">
            {formatCount(page.count)} caught
            {!junk && pace && `, ${pace}`}
            {page.pet && `. ${verdictOn(petName, page.pet)}`}
          </p>
        </>
      ) : (
        <>
          <h3 className="text-base leading-tight font-black">Not yet</h3>
          <p className="text-sm">
            {junk ? 'Somebody threw it in.' : clueOf(id)}
          </p>
        </>
      )}
    </li>
  )
}

/** Where and when to look for one that is missing. */
function clueOf(id: CatchId) {
  const { home, night, deep, salmon, old } = kindOf(id)
  if (old) return 'Bites once every other task is done.'
  if (home === 'pond') return 'Bites where you may not fish.'
  const water = WATERS.find((one) => one.id === home)?.name
  const clues = [
    night && 'at night',
    deep && 'far out',
    water && water.replace('Böhme, ', ''),
    salmon && 'in a clean river',
  ].filter(Boolean)
  return clues.length ? `Bites ${clues.join(', ')}.` : 'Bites anywhere.'
}
