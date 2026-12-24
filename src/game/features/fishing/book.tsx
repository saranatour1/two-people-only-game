import {
  CATCH_IDS,
  FISH_IDS,
  WATERS,
  kindOf,
} from '../../../../convex/lib/fishing'
import type { CatchId, Fishing } from '../../../../convex/lib/fishing'
import { Sheet } from '../../ui/sheet'
import { CatchPicture } from './picture'
import { formatLong, verdictOn } from './words'
import { formatCount } from '~/lib/format'

/** Everything that swims in the Böhme, and who caught the longest of each. */
export function Book({
  petName,
  book = {},
  nameOf,
  onClose,
}: {
  petName: string
  book: Fishing['book']
  nameOf: (id: string) => string
  onClose: () => void
}) {
  const found = FISH_IDS.filter((id) => book[id]).length
  const junk = CATCH_IDS.filter((id) => kindOf(id).junk && book[id])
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
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3">
        {[...FISH_IDS, ...junk].map((id) => (
          <Page key={id} {...{ id, petName, nameOf }} page={book[id]} />
        ))}
      </ul>
    </Sheet>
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
  const { name, german, junk } = kindOf(id)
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
          <p className="text-sm">
            {formatCount(page.count)} caught
            {page.pet && `. ${verdictOn(petName, page.pet)}`}
          </p>
        </>
      ) : (
        <>
          <h3 className="text-base leading-tight font-black">Not yet</h3>
          <p className="text-sm">{clueOf(id)}</p>
        </>
      )}
    </li>
  )
}

/** Where and when to look for one that is missing. */
function clueOf(id: CatchId) {
  const { home, night, deep } = kindOf(id)
  const water = WATERS.find((one) => one.id === home)?.name
  const clues = [
    night && 'at night',
    deep && 'far out',
    water && water.replace('Böhme, ', ''),
  ].filter(Boolean)
  return clues.length ? `Bites ${clues.join(', ')}.` : 'Bites anywhere.'
}
