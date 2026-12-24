import { cn } from 'cn'
import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useRef, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  OBSESSIONS,
  RESALE,
  SURPRISE_PRICE,
  findObsession,
  findPiece,
  isComplete,
  obsessionWith,
} from '../../../../convex/lib/obsessions'
import type {
  Collector,
  Obsession,
  Piece,
} from '../../../../convex/lib/obsessions'
import { findTownsperson } from '../../../../convex/lib/townspeople'
import { surname } from '../../surname'
import type { House } from '../../types'
import { ClosedBoxPicture } from './box-picture'
import { Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import { pictureOf } from './places'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

const tile =
  'relative flex w-full flex-col press rounded-2xl bg-white p-2.5 text-left outline-none focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring'
const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

const Picture = ({
  id,
  className,
  ...rest
}: { id: string } & ComponentProps<'img'>) => (
  <img
    src={pictureOf(id)}
    alt=""
    className={cn('mx-auto aspect-square object-contain', className)}
    {...rest}
  />
)

const Status = ({ children }: { children: ReactNode }) => (
  <p role="status" className="mt-3 min-h-6 text-sm font-medium">
    {children}
  </p>
)

/** Your collection, and everything you could spend money on. */
export function CollectionSheet({
  house,
  mine,
  now,
  onCarry,
  onClose,
}: {
  house: House
  mine: Collector | null
  now: number
  onCarry: (pieceId: string) => void
  onClose: () => void
}) {
  const obsession = findObsession(mine?.obsession)
  const [choosing, setChoosing] = useState(false)
  if (!mine || !obsession || choosing)
    return (
      <Choose
        current={obsession ?? null}
        onDone={() => setChoosing(false)}
        onClose={onClose}
      />
    )
  return (
    <Collection
      key={obsession.id}
      house={house}
      mine={mine}
      obsession={obsession}
      now={now}
      onCarry={onCarry}
      onSwitch={() => setChoosing(true)}
      onClose={onClose}
    />
  )
}

function Choose({
  current,
  onDone,
  onClose,
}: {
  current: Obsession | null
  onDone: () => void
  onClose: () => void
}) {
  const choose = useMutation(api.obsessions.choose)
  const { problem, run } = useAction()
  return (
    <Sheet
      title={current ? 'Change your hobby' : 'Pick a hobby'}
      className="w-[min(44rem,calc(100vw-2rem))]"
      onClose={current ? onDone : onClose}
    >
      <ul className="grid grid-cols-2 gap-4 p-1 sm:grid-cols-3">
        {OBSESSIONS.map(({ id, name, pieces }) => (
          <li key={id}>
            <button
              type="button"
              aria-current={current?.id === id || undefined}
              onClick={async () => {
                if (await run(() => choose({ obsession: id }))) onDone()
              }}
              className={cn(tile, current?.id === id && 'bg-accent')}
            >
              <span className="flex w-full justify-center">
                {[pieces[0], pieces[4], pieces[5]].map((piece) => (
                  <Picture
                    key={piece.id}
                    id={piece.id}
                    className="h-[min(5.5rem,14dvh)] min-w-0 flex-1"
                  />
                ))}
              </span>
              <span className="mt-1 text-center text-base font-semibold">
                {capital(name)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Status>{problem}</Status>
    </Sheet>
  )
}

/** How long an opened surprise box shows what was in it. */
const BOX_CONTENT_SHOWN_MS = 2_500

const RARITY = {
  common: null,
  rare: { label: 'Rare', className: 'bg-primary text-primary-foreground' },
  legendary: {
    label: 'Legendary',
    className: 'bg-accent text-accent-foreground',
  },
} as const

function Rarity({ of }: { of: Piece }) {
  const rarity = RARITY[of.rarity]
  return (
    rarity && (
      <span
        className={cn(
          'rounded-md px-1.5 py-0.5 text-xs font-semibold',
          rarity.className,
        )}
      >
        {rarity.label}
      </span>
    )
  )
}

function Collection({
  house,
  mine,
  obsession,
  now,
  onCarry,
  onSwitch,
  onClose,
}: {
  house: House
  mine: Collector
  obsession: Obsession
  now: number
  onCarry: (pieceId: string) => void
  onSwitch: () => void
  onClose: () => void
}) {
  const browse = useMutation(api.obsessions.browse)
  const buy = useMutation(api.obsessions.buy)
  const haggle = useMutation(api.obsessions.haggle)
  const surprise = useMutation(api.obsessions.surprise)
  const sell = useMutation(api.obsessions.sell)
  const offerSwap = useMutation(api.obsessions.offerSwap)
  const { problem, run } = useAction()
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [answer, setAnswer] = useState<string | null>(null)
  const [opened, setOpened] = useState<{ piece: string } | null>(null)
  useEffect(() => {
    if (!opened) return
    const timer = setTimeout(() => setOpened(null), BOX_CONTENT_SHOWN_MS)
    return () => clearTimeout(timer)
  }, [opened])
  // Buying or haggling takes the button away. Whoever uses the keyboard goes
  // on from the line that says how it went.
  const status = useRef<HTMLParagraphElement>(null)
  const acted = useRef(false)
  useEffect(() => {
    if (!acted.current || document.activeElement !== document.body) return
    acted.current = false
    status.current?.focus()
  }, [mine])
  // New things arrive while you look.
  useEffect(() => {
    void browse().catch(console.error)
    const timer = setInterval(() => void browse().catch(console.error), 60_000)
    return () => clearInterval(timer)
  }, [browse])

  const seller = findTownsperson(obsession.expert)?.name ?? 'Someone'
  const chosen = chosenId ? findPiece(chosenId) : undefined
  const owned = (id: string) => mine.pieces[id] ?? 0
  const offers = mine.offers.filter(({ until }) => !until || until > now)
  const act = (move: () => Promise<unknown>) => {
    setAnswer(null)
    acted.current = true
    return run(move)
  }

  return (
    <Sheet
      title={capital(obsession.name)}
      aside={
        <p className="text-xl font-semibold tabular-nums">
          {formatMoney(house.wallet)}
        </p>
      }
      className="w-[min(54rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <ul className="grid grid-cols-3 gap-3.5 p-1 sm:grid-cols-6">
        {obsession.pieces.map((piece) => {
          const count = owned(piece.id)
          return (
            <li key={piece.id}>
              <button
                type="button"
                aria-label={count ? piece.name : `${piece.name}, missing`}
                aria-pressed={chosenId === piece.id}
                onClick={() =>
                  setChosenId(chosenId === piece.id ? null : piece.id)
                }
                className={cn(tile, chosenId === piece.id && 'bg-accent')}
              >
                <Picture
                  id={piece.id}
                  className={cn(
                    'h-[min(6.5rem,17dvh)]',
                    !count && 'opacity-20 brightness-0',
                  )}
                />
                {count > 1 && (
                  <span className="absolute top-1.5 right-1.5 rounded-full bg-card px-2 py-0.5 text-sm font-semibold tabular-nums">
                    ×{count}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      {chosen && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-muted px-4 py-3">
          <div className="mr-auto min-w-40">
            <p className="flex items-center gap-2 font-semibold">
              {chosen.name}
              <Rarity of={chosen} />
            </p>
            <p className="text-sm">
              {owned(chosen.id) ? chosen.blurb : 'Still missing'}
            </p>
          </div>
          {owned(chosen.id) > 0 && (
            <Button
              variant="outline"
              className="h-10"
              onClick={() => onCarry(chosen.id)}
            >
              Carry around
            </Button>
          )}
          {owned(chosen.id) > 1 && (
            <>
              <Button
                variant="outline"
                className="h-10"
                onClick={() =>
                  void act(() =>
                    offerSwap({
                      piece: mine.swap === chosen.id ? null : chosen.id,
                    }),
                  )
                }
              >
                {mine.swap === chosen.id ? 'Take off the board' : 'Swap it'}
              </Button>
              <Button
                variant="outline"
                className="h-10"
                onClick={() => void act(() => sell({ piece: chosen.id }))}
              >
                Sell one for {formatMoney(RESALE[chosen.rarity])}
              </Button>
            </>
          )}
        </div>
      )}

      <h3 className="mt-5 mb-2 font-black">{seller} is selling</h3>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {offers.map(({ id, piece: pieceId, price, haggled, until }) => {
          const piece = findPiece(pieceId)
          if (!piece) return null
          return (
            <li
              key={id}
              className={cn(
                'relative flex flex-col rounded-xl p-2.5',
                until ? 'bg-accent text-accent-foreground' : 'bg-muted',
              )}
            >
              <Picture id={pieceId} className="h-[min(6rem,15dvh)]" />
              <p className="truncate text-sm font-medium">{piece.name}</p>
              <div className="flex min-h-6 items-center gap-1.5 text-xs">
                <Rarity of={piece} />
                {until && <TimeLeft ms={until - now} />}
              </div>
              <div className="mt-1.5 grid gap-1.5">
                <Button
                  className="h-10 tabular-nums"
                  aria-label={`Buy ${piece.name}, ${formatMoney(price)}`}
                  onClick={() => void act(() => buy({ offerId: id }))}
                >
                  Buy, {formatMoney(price)}
                </Button>
                {!haggled && (
                  <Button
                    variant="outline"
                    className="h-9 text-card-foreground"
                    aria-label={`Haggle over ${piece.name}`}
                    onClick={() =>
                      void act(async () => {
                        const line = await haggle({ offerId: id })
                        setAnswer(`${seller}: “${line}”`)
                      })
                    }
                  >
                    Haggle
                  </Button>
                )}
              </div>
            </li>
          )
        })}
        <li className="flex flex-col rounded-xl bg-muted p-2.5">
          {opened ? (
            <Picture
              id={opened.piece}
              className="h-[min(6rem,15dvh)] transition duration-300 motion-reduce:transition-none starting:scale-50 starting:opacity-0"
            />
          ) : (
            <ClosedBoxPicture className="mx-auto h-[min(6rem,15dvh)]" />
          )}
          <p className="truncate text-sm font-medium">
            {opened ? findPiece(opened.piece)?.name : 'Surprise box'}
          </p>
          <div className="min-h-6" />
          <Button
            className="mt-1.5 h-10 tabular-nums"
            onClick={() =>
              void act(async () => {
                const got = await surprise()
                setOpened({ piece: got })
                setAnswer(`Inside: ${findPiece(got)?.name}.`)
              })
            }
          >
            Open, {formatMoney(SURPRISE_PRICE)}
          </Button>
        </li>
      </ul>
      <div className="mt-3 flex items-center gap-4">
        <p
          ref={status}
          role="status"
          tabIndex={-1}
          className="mr-auto min-h-6 rounded-md text-sm font-medium outline-none focus-visible:outline-3 focus-visible:outline-ring"
        >
          {problem ??
            [
              answer,
              isComplete(obsession, mine.pieces) &&
                'That is all of them. Now what?',
            ]
              .filter(Boolean)
              .join(' ')}
        </p>
        <Button variant="outline" className="h-10" onClick={onSwitch}>
          Change hobby
        </Button>
      </div>
    </Sheet>
  )
}

const countdown = new Intl.NumberFormat(undefined, { minimumIntegerDigits: 2 })
function TimeLeft({ ms }: { ms: number }) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return (
    <span className="font-semibold tabular-nums">
      {Math.floor(seconds / 60)}:{countdown.format(seconds % 60)}
    </span>
  )
}

/** The cork board on the landing: one spare piece for another, equally rare. */
export function BoardSheet({
  house,
  mine,
  board,
  onClose,
}: {
  house: House
  mine: Collector | null
  board: FunctionReturnType<typeof api.obsessions.board>
  onClose: () => void
}) {
  const swap = useMutation(api.obsessions.swap)
  const offerSwap = useMutation(api.obsessions.offerSwap)
  const { problem, run } = useAction()
  const spares = Object.entries(mine?.pieces ?? {}).flatMap(([id, count]) => {
    const piece = findPiece(id)
    return piece && count > 1 ? [piece] : []
  })
  const others = board.filter((one) => !one.mine)
  return (
    <Sheet
      title="Swaps"
      className="w-[min(40rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {others.length === 0 ? (
        <p>The neighbours have nothing up right now.</p>
      ) : (
        <ul className="grid gap-2">
          {others.map(({ flat, piece: id, wants }, index) => {
            const piece = findPiece(id)
            if (!piece) return null
            const useful = obsessionWith(id)?.id === mine?.obsession
            const fair = spares.filter(
              (one) =>
                useful &&
                one.rarity === piece.rarity &&
                one.id !== id &&
                obsessionWith(one.id)?.id === wants,
            )
            return (
              <li
                key={`${flat}${id}${index}`}
                className="flex flex-wrap items-center gap-3 rounded-xl bg-muted p-2.5"
              >
                <Picture id={id} className="mx-0 size-20" />
                <div className="mr-auto">
                  <p className="flex items-center gap-2 font-semibold">
                    {piece.name}
                    <Rarity of={piece} />
                  </p>
                  {house.building !== null && (
                    <p className="text-sm">
                      {surname(house.building, flat)} collects{' '}
                      {findObsession(wants)?.name}
                    </p>
                  )}
                </div>
                {fair.length === 0 && (
                  <p className="text-sm">
                    {useful ? 'You have no fair swap' : 'Not your thing'}
                  </p>
                )}
                {fair.map((give) => (
                  <Button
                    key={give.id}
                    className="h-10"
                    onClick={() =>
                      void run(() => swap({ flat, piece: id, mine: give.id }))
                    }
                  >
                    Give {give.name}
                  </Button>
                ))}
              </li>
            )
          })}
        </ul>
      )}
      {spares.length > 0 && (
        <>
          <h3 className="mt-5 mb-2 font-black">Pin up a spare</h3>
          <ul className="grid grid-cols-3 gap-3.5 p-1 sm:grid-cols-5">
            {spares.map(({ id, name }) => {
              const up = mine?.swap === id
              return (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={up}
                    onClick={() =>
                      void run(() => offerSwap({ piece: up ? null : id }))
                    }
                    className={cn(tile, up && 'bg-accent')}
                  >
                    <Picture id={id} className="h-20" />
                    <span className="w-full truncate text-center text-sm">
                      {name}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <Status>
        {problem ??
          (spares.length === 0
            ? 'Bring something you have twice, and pin it up here.'
            : null)}
      </Status>
    </Sheet>
  )
}
