import { cn } from 'cn'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  FORM,
  FORM_RULES,
  PERMIT_FEE,
  PHOTO_PRICE,
  askedFor,
  payFor,
} from '../../../../convex/lib/offices'
import type { Job, Paper } from '../../../../convex/lib/offices'
import { Sheet } from '../../ui/sheet'
import { Button } from '~/components/ui/button'
import { formatLeft, formatMoney } from '~/lib/format'

const width = 'w-[min(420px,calc(100vw-2rem))]'
const big = 'h-12 text-base'

const Status = ({ children }: { children: ReactNode }) => (
  <p role="status" className="min-h-5 text-sm font-medium">
    {children}
  </p>
)

/** What you have, what is missing, and where to get it. */
export function FolderSheet({
  papers,
  asked,
  readyIn,
  hasPermit,
  onClose,
}: {
  papers: ReadonlyArray<Paper>
  asked: number | undefined
  /** Milliseconds until the card is printed, or null before that. */
  readyIn: number | null
  hasPermit: boolean
  onClose: () => void
}) {
  return (
    <Sheet title="Residence permit" className={width} onClose={onClose}>
      {hasPermit ? (
        <p className="text-sm">
          You have one. The Agentur für Arbeit now has a job for you that nobody
          else can do.
        </p>
      ) : readyIn !== null ? (
        <p className="text-sm">
          {readyIn > 0
            ? `Being printed. Ready in ${formatLeft(readyIn)}.`
            : 'Ready. Collect it from the boxes in the Ausländerbehörde.'}
        </p>
      ) : (
        <ul className="grid gap-2">
          {askedFor(asked).map(({ id, name, where }) => {
            const has = papers.includes(id)
            return (
              <li
                key={id}
                className="flex items-center gap-3 rounded-xl bg-muted px-4 py-3 text-sm"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{name}</span>
                  {!has && <span>{where}</span>}
                </span>
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-xs font-semibold',
                    has
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-accent text-accent-foreground',
                  )}
                >
                  {has ? 'In the folder' : 'Missing'}
                </span>
              </li>
            )
          })}
          <li className="px-1 text-sm">
            Then hand it in at the counter. The fee is {formatMoney(PERMIT_FEE)}
            .
          </li>
        </ul>
      )}
    </Sheet>
  )
}

export function FormSheet({
  problem,
  onHandIn,
  onClose,
}: {
  problem: string | null
  /** Gives back the field that is wrong, null if none is, undefined if it failed. */
  onHandIn: (answers: Array<number>) => Promise<number | null | undefined>
  onClose: () => void
}) {
  const [answers, setAnswers] = useState<Array<number>>(FORM.map(() => -1))
  const [says, setSays] = useState<string | null>(null)
  return (
    <Sheet title="Form A 38, page 1 of 1" className={width} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={async (event) => {
          event.preventDefault()
          const wrong = await onHandIn(answers)
          if (wrong === undefined) return
          if (wrong === null) return onClose()
          setSays(`Field ${wrong + 1} is wrong. Here is a new form.`)
          setAnswers(FORM.map(() => -1))
        }}
      >
        <p className="text-xs">{FORM_RULES}</p>
        {FORM.map(({ label, options }, field) => (
          <fieldset key={label} className="grid gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
            <div className="flex flex-wrap gap-2">
              {options.map((option, index) => (
                <label
                  key={option}
                  className="flex h-10 cursor-pointer items-center rounded-lg border bg-background px-3 text-sm has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-ring"
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`field-${field}`}
                    checked={answers[field] === index}
                    onChange={() =>
                      setAnswers((now) =>
                        now.map((one, at) => (at === field ? index : one)),
                      )
                    }
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <Status>{problem ?? says}</Status>
        <Button type="submit" className={big}>
          Into the folder
        </Button>
      </form>
    </Sheet>
  )
}

const FACES = [
  { says: 'Smiling', mouth: 'M38 68 Q50 82 62 68', eyes: 4 },
  { says: 'Blinking', mouth: 'M40 72 H60', eyes: 0.8 },
  { says: 'Neutral', mouth: 'M40 72 H60', eyes: 4 },
  {
    says: 'Surprised',
    mouth: 'M46 72 a4 5 0 1 0 8 0 a4 5 0 1 0 -8 0',
    eyes: 6,
  },
] as const
/** Not in order, so that nobody can count along. */
const TURNS = [0, 3, 1, 2, 0, 1, 3, 2, 1, 0, 2, 3]
const FACE_MS = 850

export function PhotoSheet({
  problem,
  onPhoto,
  onClose,
}: {
  problem: string | null
  onPhoto: () => Promise<boolean>
  onClose: () => void
}) {
  const [turn, setTurn] = useState(0)
  const [says, setSays] = useState('Look neutral. The booth decides what is.')
  useEffect(() => {
    const timer = setInterval(() => setTurn((now) => now + 1), FACE_MS)
    return () => clearInterval(timer)
  }, [])
  const face = FACES[TURNS[turn % TURNS.length]]
  return (
    <Sheet title="Photo booth" className={width} onClose={onClose}>
      <div className="grid gap-4">
        <svg
          viewBox="0 0 100 110"
          role="img"
          aria-label={face.says}
          className="mx-auto w-44 rounded-lg border bg-[#dfe3e4]"
        >
          <path
            d="M50 20 Q82 22 84 66 Q86 90 88 110 H12 Q14 90 16 66 Q18 22 50 20Z"
            fill="#8fd3b0"
          />
          <path
            d="M50 21 Q46 10 36 9 Q38 20 50 21 Q54 8 66 8 Q63 20 50 21Z"
            fill="#5b9c6d"
          />
          {[39, 61].map((x) => (
            <ellipse
              key={x}
              cx={x}
              cy="52"
              rx="3.6"
              ry={face.eyes}
              fill="#241b17"
            />
          ))}
          <path
            d={face.mouth}
            fill="none"
            stroke="#6e3529"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
        <Status>{problem ?? says}</Status>
        <Button
          className={big}
          onClick={async () => {
            if (face.says !== 'Neutral')
              return setSays(`Not accepted: ${face.says.toLowerCase()}. Again.`)
            if (await onPhoto()) onClose()
          }}
        >
          Take the photo, {formatMoney(PHOTO_PRICE)}
        </Button>
      </div>
    </Sheet>
  )
}

/** What the clerk had to say about it. */
export function AnswerSheet({
  title,
  text,
  onClose,
}: {
  title: string
  text: string
  onClose: () => void
}) {
  return (
    <Sheet title={title} className={width} onClose={onClose}>
      <div className="grid gap-4">
        <p className="text-sm">{text}</p>
        <Button className={big} onClick={onClose}>
          Thank you
        </Button>
      </div>
    </Sheet>
  )
}

const minutes = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'minute',
  unitDisplay: 'long',
})

/** The jobs on the board. At the counter you can take one. */
export function JobsSheet({
  jobs,
  payOf,
  problem,
  onTake,
  onClose,
}: {
  jobs: ReadonlyArray<Job>
  /** What is left of it after tax. */
  payOf: (pay: number) => number
  problem: string | null
  /** Only at the counter, when it is your turn. */
  onTake: ((job: Job, answer: number) => void) | null
  onClose: () => void
}) {
  const [job, setJob] = useState<Job | null>(null)
  if (job && onTake)
    return (
      <Sheet title={job.name} className={width} onClose={onClose}>
        <div className="grid gap-3">
          <p className="text-sm">{job.question}</p>
          {job.answers.map((answer, index) => (
            <Button
              key={answer}
              variant="outline"
              className={big}
              onClick={() => onTake(job, index)}
            >
              {answer}
            </Button>
          ))}
          <Status>{problem}</Status>
        </div>
      </Sheet>
    )
  return (
    <Sheet
      title={onTake ? 'What can you do?' : 'Job board'}
      className={width}
      onClose={onClose}
    >
      <ul className="grid gap-2">
        {jobs.map((one) => (
          <li
            key={one.id}
            className="flex items-center gap-3 rounded-xl bg-muted px-4 py-3 text-sm"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{one.name}</span>
              <span className="block">{one.blurb}</span>
              <span className="tabular-nums">
                {minutes.format(one.minutes)}, {formatMoney(payOf(one.pay))} to{' '}
                {formatMoney(payOf(payFor(one, one.right)))}
              </span>
            </span>
            {onTake && (
              <Button className="h-10 px-4" onClick={() => setJob(one)}>
                Apply
              </Button>
            )}
          </li>
        ))}
      </ul>
      {!onTake && (
        <p className="mt-3 text-sm">
          Take a number and apply at the counter. A good answer pays more.
        </p>
      )}
    </Sheet>
  )
}
