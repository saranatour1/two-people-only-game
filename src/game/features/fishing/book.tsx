import type { ReactNode } from 'react'
import {
  CLEANER,
  FISH_IDS,
  JUNK_IDS,
  TACKLE,
  TACKLE_IDS,
  WATERS,
  kindOf,
} from '../../../../convex/lib/fishing'
import type { CatchId, Fishing, TackleId } from '../../../../convex/lib/fishing'
import { BarButton } from '../../ui/bar-button'
import { Sheet } from '../../ui/sheet'
import { CatchPicture } from './picture'
import { formatLong, verdictOn } from './words'
import { formatCount } from '~/lib/format'

/** Everything that swims in the Böhme, and who caught the longest of each. */
export function Book({
  petName,
  book = {},
  tackle,
  wallet,
  trash,
  licence,
  onBuy,
  nameOf,
  onClose,
}: {
  petName: string
  book: Fishing['book']
  tackle: ReadonlyArray<TackleId>
  wallet: number
  /** How much of it you two have pulled out so far. */
  trash: number
  /** What it says about yours, and about your partner's. */
  licence: ReactNode
  onBuy: (id: TackleId) => void
  nameOf: (id: string) => string
  onClose: () => void
}) {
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
      {licence}
      <section className="mb-6">
        <h3 className="mb-2 text-lg font-black">Tackle</h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {TACKLE_IDS.map((id) => (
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
  return (
    <li className="flex items-center gap-3 rounded-xl bg-muted px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <h4 className="text-base leading-tight font-black">{name}</h4>
        <p className="mt-0.5 text-sm leading-snug">{says}</p>
        {!isYours && wallet < price && (
          <p className="mt-0.5 text-sm font-semibold">
            You are €{price - wallet} short.
          </p>
        )}
      </div>
      {isYours ? (
        <p className="text-sm font-bold">Yours</p>
      ) : (
        <BarButton strong={wallet >= price} onClick={onBuy}>
          Buy, €{price}
        </BarButton>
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
    <li className="grid content-start rounded-xl bg-muted p-2.5">
      <CatchPicture
        id={id}
        isUnknown={!page}
        className="mb-2 w-full rounded-lg bg-white p-1.5"
      />
      {page ? (
        <>
          <h3 className="text-base leading-tight font-black">{name}</h3>
          <p lang="de" className="text-sm">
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
  const { home, night, deep, salmon } = kindOf(id)
  const water = WATERS.find((one) => one.id === home)?.name
  const clues = [
    night && 'at night',
    deep && 'far out',
    water && water.replace('Böhme, ', ''),
    salmon && 'in a clean river',
  ].filter(Boolean)
  return clues.length ? `Bites ${clues.join(', ')}.` : 'Bites anywhere.'
}
