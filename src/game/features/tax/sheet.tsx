import { asset } from '~/assets'
import { useMutation, useQuery } from 'convex/react'
import { cn } from 'cn'
import { useEffect, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import type { Id } from '../../../../convex/_generated/dataModel'
import {
  FIELDS,
  PILES,
  YEAR,
  browFor,
  claimsOf,
  isFull,
  monthName,
  mustFile,
  sourceOf,
  sumUp,
} from '../../../../convex/lib/tax'
import type { FieldId, Pile, Receipt } from '../../../../convex/lib/tax'
import { Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import type { Run } from '../../use-action'
import type { FeatureGame } from '../feature'
import { BROW_SAYS, QuastFace } from './quast'
import { rustle, stamp } from './sound'
import { Row } from './sums'
import type { TaxYear } from './types'
import { Button } from '~/components/ui/button'
import { formatLeft, formatMoney } from '~/lib/format'

/** The form, the shoebox and whatever became of the last one. */
export function TaxSheet({
  game,
  tax,
  readingFor,
  onPost,
  onAnswer,
}: {
  game: FeatureGame
  tax: TaxYear
  /** Milliseconds until the Finanzamt has finished reading. */
  readingFor: number
  onPost: () => void
  onAnswer: () => void
}) {
  const { house } = game
  const receipts = useQuery(api.tax.receipts, { householdId: house._id })
  const { problem, run } = useAction()
  const full = isFull(tax)
  const claims = claimsOf(tax, receipts ?? [], house.petName)
  const sums = sumUp(tax.base, claims)
  return (
    <Sheet
      title={`Tax return, year ${tax.year}`}
      aside={<p className="text-sm font-semibold">{monthName(tax.months)}</p>}
      className="w-[min(58rem,calc(100vw-2rem))]"
      onClose={game.close}
    >
      <div className="grid gap-5">
        {tax.sent && (
          <LastOne
            sent={tax.sent}
            readingFor={readingFor}
            isHome={game.place === 'flat'}
            onPost={onPost}
            onAnswer={onAnswer}
          />
        )}
        <Months count={tax.months} />
        {/* What you say on the left, what comes of it on the right. */}
        <div className="grid items-start gap-5 md:grid-cols-2">
          <div className="grid min-w-0 gap-5">
            <Shoebox
              game={game}
              receipts={receipts ?? null}
              piles={tax.piles}
              run={run}
            />
            <Fields answers={tax.answers} petName={house.petName} run={run} />
          </div>
          <div className="grid min-w-0 gap-4 md:sticky md:top-0">
            <dl className="grid gap-1.5 text-sm">
              <Row name="On your payslips" sum={formatMoney(tax.base.wages)} />
              <Row
                name="Paid to the Finanzamt already"
                sum={formatMoney(tax.base.paid)}
              />
              <Row
                name={tax.together ? 'Tax due, married' : 'Tax due'}
                sum={formatMoney(tax.base.owed)}
              />
              <Row
                name={sums.byRate ? 'Work, flat rate' : 'Work'}
                sum={formatMoney(sums.work)}
                isSmall
              />
              <Row
                name="Home and health"
                sum={formatMoney(sums.other)}
                isSmall
              />
              <Row
                name="A quarter of that comes back"
                sum={formatMoney(sums.off)}
              />
            </dl>
            <p
              className={cn(
                'flex items-baseline justify-between rounded-xl px-4 py-3 text-lg font-semibold',
                sums.refund < 0
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-accent',
              )}
            >
              {sums.refund < 0 ? 'You will have to pay' : 'You get back'}
              <span className="text-2xl tabular-nums">
                {formatMoney(Math.abs(sums.refund))}
              </span>
            </p>
            <Quast brow={browFor(claims, false)} />
            {full && !tax.sent ? (
              <Signatures
                game={game}
                signed={tax.signed}
                refund={sums.refund}
                isReady={receipts !== undefined}
                run={run}
              />
            ) : (
              <p className="text-sm">
                {full
                  ? 'You can sign this one when the last one is done.'
                  : 'You can sign it when the year is over. Every shift takes a month or more.'}
              </p>
            )}
            {full && mustFile(tax.base) && (
              <p className="text-sm">
                One of you is in class III, so you have to file. If you do not,
                the Finanzamt guesses.
              </p>
            )}
            <p role="status" className="text-sm font-medium empty:hidden">
              {problem}
            </p>
          </div>
        </div>
      </div>
    </Sheet>
  )
}

function Months({ count }: { count: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Tax year"
      aria-valuemin={0}
      aria-valuemax={YEAR}
      aria-valuenow={count}
      aria-valuetext={`${count} of ${YEAR} months`}
      className="grid grid-cols-12 gap-1"
    >
      {Array.from({ length: YEAR }, (_, month) => (
        <span
          key={month}
          className={cn(
            'rounded-md py-1 text-center text-xs font-semibold',
            month < count
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {monthName(month).slice(0, 1)}
        </span>
      ))}
    </div>
  )
}

/** The return before this one, wherever it is. */
function LastOne({
  sent,
  readingFor,
  isHome,
  onPost,
  onAnswer,
}: {
  sent: NonNullable<TaxYear['sent']>
  readingFor: number
  isHome: boolean
  onPost: () => void
  onAnswer: () => void
}) {
  const [text, action] = sent.decided
    ? ['There is a letter in your mailbox, on the landing.', null]
    : sent.question
      ? [
          'Frau Quast is in your living room.',
          isHome ? (
            <Button key="answer" className="h-10" onClick={onAnswer}>
              Answer her
            </Button>
          ) : null,
        ]
      : sent.postedAt !== undefined
        ? [
            readingFor > 0
              ? `The Finanzamt is reading it. ${formatLeft(readingFor)}`
              : 'The Finanzamt is reading the last line.',
            null,
          ]
        : [
            'Signed, and in its envelope. The Finanzamt has a letterbox, and no email.',
            <Button key="post" className="h-10" onClick={onPost}>
              Take it there
            </Button>,
          ]
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-accent px-4 py-3">
      <p className="text-sm">
        <span className="font-semibold">Year {sent.year}. </span>
        <span className="tabular-nums">{text}</span>
      </p>
      {action}
    </div>
  )
}

const Heading = ({ children }: { children: string }) => (
  <h3 className="mb-2 text-sm font-semibold">{children}</h3>
)

/** Paper is a comfortable place. On some receipts there is a pet. */
const isUnderPet = (receipt: Receipt, index: number) =>
  (receipt.amount + index) % 3 === 0

function Shoebox({
  game,
  receipts,
  piles,
  run,
}: {
  game: FeatureGame
  receipts: ReadonlyArray<Receipt> | null
  piles: TaxYear['piles']
  run: Run
}) {
  const sort = useMutation(api.tax.sort)
  const [taken, setTaken] = useState<string | null>(null)
  const [lifted, setLifted] = useState<ReadonlyArray<string>>([])
  const [stuck, setStuck] = useState<string | null>(null)
  const { house, petAt, outfit } = game
  const all = receipts ?? []
  const unsorted = all.filter(({ id }) => !piles[id])
  // From both ends, so that two people do not pull at the same receipt.
  const now =
    all.find(({ id }) => id === taken) ?? unsorted.at(outfit ? -1 : 0) ?? null
  const petHome = petAt === null || petAt.at === 'flat'
  const petOn =
    now !== null &&
    petHome &&
    !lifted.includes(now.id) &&
    isUnderPet(now, all.indexOf(now))
  const put = (pile: Pile) => {
    if (!now) return
    if (petOn) return setStuck(now.id)
    void run(() => sort({ receipt: now.id as Id<'events'>, pile })).then(
      (sorted) => {
        if (!sorted) return
        rustle()
        setTaken(null)
      },
    )
  }
  return (
    <section>
      <Heading>The shoebox</Heading>
      <div className="grid gap-3">
        <div className="relative grid h-36 place-items-center overflow-hidden rounded-xl bg-[#c96a3d]/25">
          {now ? (
            <>
              <Slip key={now.id} receipt={now} />
              {petOn && (
                <button
                  type="button"
                  className="group absolute inset-0 rounded-xl text-sm font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
                  onClick={() => setLifted([...lifted, now.id])}
                >
                  <img
                    src={asset(`/looks/${house.look}.webp`)}
                    alt=""
                    className="mx-auto h-36 w-52 rounded-[45%] object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-lg bg-primary px-3 py-1.5 text-primary-foreground group-hover:bg-primary/85">
                    {stuck === now.id
                      ? `You pull. ${house.petName} is heavier. Lift first.`
                      : `Lift ${house.petName} off the receipt`}
                  </span>
                </button>
              )}
            </>
          ) : (
            <p className="px-6 text-center text-sm">
              {receipts === null
                ? ''
                : all.length === 0
                  ? 'Empty. Spend some money first, and keep the receipt.'
                  : 'All sorted. That is not the same as all correct.'}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {PILES.map(({ id, name, german }) => {
            const inside = all.filter((receipt) => piles[receipt.id] === id)
            return (
              <div key={id} className="grid min-w-0 content-start gap-1">
                <Button
                  variant="secondary"
                  className="h-auto min-h-12 flex-col items-start gap-0 px-3 py-1.5 text-left whitespace-normal"
                  onClick={() => put(id)}
                >
                  <span className="text-base font-semibold">{name}</span>
                  <span className="text-xs font-normal">{german}</span>
                </Button>
                {inside.map((receipt) => (
                  <button
                    key={receipt.id}
                    type="button"
                    title="Take it out again"
                    className={cn(
                      'flex min-w-0 justify-between gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring',
                      receipt.id === taken && 'bg-muted font-semibold',
                    )}
                    onClick={() => setTaken(receipt.id)}
                  >
                    <span className="truncate">{receipt.what}</span>
                    <span className="tabular-nums">
                      {formatMoney(receipt.amount)}
                    </span>
                  </button>
                ))}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** Thermal paper. It fades while you look at it. */
const Slip = ({ receipt }: { receipt: Receipt }) => (
  <div className="w-60 -rotate-2 animate-in bg-white px-4 py-3 font-mono text-[#33302c] shadow-md duration-200 slide-in-from-top-6 motion-reduce:animate-none">
    <p className="text-center text-xs font-semibold uppercase">
      {sourceOf(receipt.kind).from}
    </p>
    <div className="my-1.5 border-y border-dashed border-[#33302c]/40 py-1.5">
      <p className="line-clamp-2 text-xs">{receipt.what}</p>
    </div>
    <p className="flex justify-between text-sm font-semibold">
      <span>SUMME</span>
      <span>{formatMoney(receipt.amount)}</span>
    </p>
  </div>
)

function Fields({
  answers,
  petName,
  run,
}: {
  answers: TaxYear['answers']
  petName: string
  run: Run
}) {
  const fill = useMutation(api.tax.fill)
  const pick = (field: FieldId, option: number) =>
    void run(() => fill({ field, option }))
  return (
    <section>
      <Heading>The form</Heading>
      <div className="grid gap-4">
        {FIELDS.map(({ id, label, options }) => (
          <fieldset key={id}>
            <legend className="mb-1.5 text-sm">
              {label.replace('{pet}', () => petName)}
            </legend>
            <div className="flex flex-wrap gap-2">
              {options.map(({ says, amount }, option) => (
                <label
                  key={says}
                  className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 text-sm has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-ring"
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`tax-${id}`}
                    checked={(answers[id] ?? 0) === option}
                    onChange={() => pick(id, option)}
                  />
                  {says}
                  {amount > 0 && (
                    <span className="font-semibold tabular-nums">
                      {formatMoney(amount)}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </section>
  )
}

const Quast = ({ brow }: { brow: ReturnType<typeof browFor> }) => (
  <div className="flex items-center gap-3">
    <QuastFace brow={brow} className="size-20 shrink-0" />
    <p className="text-sm">
      <span className="font-semibold">Frau Quast, Finanzamt. </span>
      {BROW_SAYS[brow]}
    </p>
  </div>
)

function Signatures({
  game,
  signed,
  refund,
  isReady,
  run,
}: {
  game: FeatureGame
  signed: TaxYear['signed']
  refund: number
  isReady: boolean
  run: Run
}) {
  const sign = useMutation(api.tax.sign)
  const { me, house, partner } = game
  const isAround = Boolean(partner?.online && partner.doing.state === 'free')
  const iSigned = signed.includes(me._id)
  const theySigned = partner !== null && signed.includes(partner.id)
  const put = (forPartner: boolean) => {
    if (!isReady) return
    void run(() => sign({ refund, forPartner })).then((ok) => ok && stamp())
  }
  // Somebody changed a number, and now the signatures are gone.
  const [had, setHad] = useState(signed.length)
  const [isUndone, setUndone] = useState(false)
  useEffect(() => {
    if (signed.length < had) setUndone(true)
    if (signed.length > had) setUndone(false)
    setHad(signed.length)
  }, [signed.length, had])
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-4">
        {house.players.map(({ _id, name }) => (
          <div key={_id}>
            <div className="h-11 border-b-2 border-foreground/50">
              {signed.includes(_id) && <Scribble name={name} />}
            </div>
            <p className="mt-1 text-xs">{name}</p>
          </div>
        ))}
      </div>
      {!iSigned ? (
        <Button className="h-12 text-base" onClick={() => put(false)}>
          Sign
        </Button>
      ) : partner && !theySigned && !isAround ? (
        <Button
          variant="outline"
          className="h-12 text-base"
          onClick={() => put(true)}
        >
          Sign for {partner.name}
        </Button>
      ) : null}
      <p className="text-sm empty:hidden">
        {isUndone && !iSigned
          ? 'Something was changed, so it has to be signed again.'
          : iSigned && partner && !theySigned
            ? isAround
              ? `Now ${partner.name} has to sign.`
              : `${partner.name} is not here. Frau Quast knows what a forged signature looks like.`
            : theySigned && !iSigned
              ? `${partner?.name} has signed. Read it first.`
              : null}
      </p>
    </div>
  )
}

/** A signature. Every name has its own, and nobody can read any of them. */
function Scribble({ name }: { name: string }) {
  const points = Array.from(name.toLowerCase()).map((letter, index) => {
    const height = (letter.codePointAt(0)! % 11) - 5
    return `q ${4 + (index % 2) * 3} ${-14 - height * 1.6} ${9} ${height * 0.5} t ${5} ${-height * 0.4}`
  })
  return (
    <svg
      viewBox="0 0 130 44"
      className="h-full w-full text-[#23418f]"
      preserveAspectRatio="xMinYMid meet"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={`Signed by ${name}`}
    >
      <path d={`M8 30 ${points.join(' ')} q 14 8 34 -6`} />
    </svg>
  )
}
