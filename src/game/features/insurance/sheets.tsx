import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from 'cn'
import {
  CHECKUP_BONUS,
  DOCTOR,
  KASSE,
  PRIVATE_FEE,
  SHOTS,
  isValid,
  letterText,
} from '../../../../convex/lib/insurance'
import type { Card, ShotId } from '../../../../convex/lib/insurance'
import type { Look } from '../../../../convex/lib/look'
import { Sheet } from '../../ui/sheet'
import { HealthCard, Shot } from './card'
import { SheepLogo } from './icons'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

const width = 'w-[min(440px,calc(100vw-2rem))]'
const big = 'h-12 text-base'

export type Holder = {
  name: string
  look: Look
  number: string
  card: Card
}

const Problem = ({ children }: { children: string | null }) =>
  children && (
    <p role="alert" className="text-sm font-medium text-destructive">
      {children}
    </p>
  )

/** The Kasse worries about you, on paper. */
export function LetterSheet({
  name,
  until,
  now,
  next,
  onClose,
}: {
  name: string
  until: number
  now: number
  /** What to do about it. */
  next: string
  onClose: () => void
}) {
  // It says what it said when it was opened.
  const [{ subject, text }] = useState(() => letterText(until, now))
  return (
    <Sheet title={`Post from the ${KASSE}`} className={width} onClose={onClose}>
      <div className="grid gap-4">
        <div className="grid gap-3 rounded-lg border bg-[#fdfbf5] p-5 text-sm text-[#2b2530]">
          <div className="flex items-center gap-2 text-[#6d3f82]">
            <SheepLogo className="size-8 rounded-full bg-[#a873bb] p-0.5" />
            <span className="font-semibold">{KASSE}</span>
          </div>
          <p className="font-semibold">{subject}</p>
          <p>Dear {name},</p>
          <p>{text}</p>
          <p>
            With healthy regards
            <br />
            Your {KASSE}
          </p>
          <p className="text-xs">
            This letter was made by a machine and is valid without a signature,
            a smile or a reason.
          </p>
        </div>
        <p className="text-sm">{next}</p>
        <Button className={big} onClick={onClose}>
          All right
        </Button>
      </div>
    </Sheet>
  )
}

/** Whoever took the photos decides which one lasts for years. */
export function PickSheet({
  name,
  look,
  shots,
  problem,
  onSend,
  onAgain,
  onClose,
}: {
  name: string
  look: Look
  shots: ReadonlyArray<ShotId>
  problem: string | null
  onSend: (shot: ShotId) => void
  onAgain: () => void
  onClose: () => void
}) {
  const [picked, setPicked] = useState<ShotId | null>(null)
  const shot = picked && shots.includes(picked) ? picked : shots[0]
  return (
    <Sheet
      title={`Photos of ${name}`}
      className="w-[min(560px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <div className="grid gap-4">
        <p className="text-sm">
          One of them goes on the card. {name} sees it when the envelope is
          open, and not before.
        </p>
        <div className="grid grid-cols-3 gap-3">
          {shots.map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={one === shot}
              onClick={() => setPicked(one)}
              className={cn(
                'grid content-start gap-1.5 rounded-xl border-3 p-2 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-ring',
                one === shot ? 'border-primary bg-muted' : 'border-transparent',
              )}
            >
              <Shot look={look} shot={one} />
              {SHOTS[one].name}
            </button>
          ))}
        </div>
        <Problem>{problem}</Problem>
        <div className="flex flex-wrap gap-2">
          <Button className={cn(big, 'flex-1')} onClick={() => onSend(shot)}>
            Send it to the Kasse
          </Button>
          <Button variant="outline" className={big} onClick={onAgain}>
            Take three more
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

const COUNT_MS = 900

/** For whoever has nobody to press the button. */
export function TimerSheet({
  look,
  problem,
  onTake,
  onClose,
}: {
  look: Look
  problem: string | null
  /** Gives back what the app chose, or nothing if it failed. */
  onTake: () => Promise<ShotId | undefined>
  onClose: () => void
}) {
  const [count, setCount] = useState(3)
  const [shot, setShot] = useState<ShotId | null>(null)
  const taken = useRef(false)
  useEffect(() => {
    if (count > 0) {
      const timer = setTimeout(() => setCount(count - 1), COUNT_MS)
      return () => clearTimeout(timer)
    }
    if (taken.current) return
    taken.current = true
    void onTake().then((got) => got && setShot(got))
  }, [count, onTake])
  return (
    <Sheet title="Self-timer" className={width} onClose={onClose}>
      <div className="grid gap-4">
        <div className="mx-auto w-44">
          {shot ? (
            <Shot look={look} shot={shot} />
          ) : (
            <span
              role="timer"
              className="grid aspect-[11/14] place-items-center rounded-md bg-[#e4e6e3] text-7xl font-bold text-[#2b2530] tabular-nums"
            >
              {count || ''}
            </span>
          )}
        </div>
        <p role="status" className="text-sm">
          {shot
            ? `“${SHOTS[shot].name}”. The app picked it, sent it, and thanked itself.`
            : 'Stand still. Look normal. The app sends the best one right away.'}
        </p>
        <Problem>{problem}</Problem>
        <Button className={big} onClick={onClose}>
          {shot ? 'Oh well' : 'Never mind'}
        </Button>
      </div>
    </Sheet>
  )
}

/** The envelope, and then what is in it. */
export function EnvelopeSheet({
  holder,
  now,
  isOpen,
  problem,
  onOpen,
  onClose,
}: {
  holder: Holder
  now: number
  /** Whether the card in `holder` is the new one. */
  isOpen: boolean
  problem: string | null
  onOpen: () => void
  onClose: () => void
}) {
  const { shot, by } = holder.card
  return (
    <Sheet
      title={isOpen ? 'Your new card' : 'It feels like plastic'}
      className={width}
      onClose={onClose}
    >
      <div className="grid gap-4">
        {isOpen ? (
          <>
            <div className="animate-in duration-500 zoom-in-75 slide-in-from-bottom-16 motion-reduce:animate-none">
              <HealthCard {...holder} now={now} />
            </div>
            {shot && (
              <div className="grid gap-1 text-sm">
                <p className="font-semibold">
                  “{SHOTS[shot].name}”.{' '}
                  {by ? `${by} chose this one.` : 'The app chose this one.'}
                </p>
                <p>A note from the Kasse: “{SHOTS[shot].remark}”</p>
              </div>
            )}
            <Button className={big} onClick={onClose}>
              Into the wallet
            </Button>
          </>
        ) : (
          <>
            <div className="relative aspect-[1.6] w-full rounded-lg border bg-[#fbf8ef] p-4 text-sm text-[#2b2530]">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#6d3f82]">
                <SheepLogo className="size-7 rounded-full bg-[#a873bb] p-0.5" />
                {KASSE}
              </span>
              <span className="absolute top-1/2 left-[38%]">
                {holder.name}
                <br />
                Marktstraße, Soltau
              </span>
              <span className="absolute top-4 right-4 grid h-14 w-11 place-items-center border-2 border-dotted border-[#a873bb] text-xs font-semibold text-[#6d3f82]">
                0,95
              </span>
            </div>
            <Problem>{problem}</Problem>
            <Button className={big} onClick={onOpen}>
              Open it
            </Button>
          </>
        )}
      </div>
    </Sheet>
  )
}

/** Both cards, and what happens next with each of them. */
export function KasseSheet({
  holders,
  now,
  onClose,
}: {
  holders: ReadonlyArray<Holder & { next: string }>
  now: number
  onClose: () => void
}) {
  return (
    <Sheet
      title={KASSE}
      className={holders.length > 1 ? 'w-[min(780px,calc(100vw-2rem))]' : width}
      onClose={onClose}
    >
      <ul className={cn('grid gap-5', holders.length > 1 && 'sm:grid-cols-2')}>
        {holders.map(({ next, ...holder }) => (
          <li key={holder.number} className="grid content-start gap-2">
            <HealthCard {...holder} now={now} />
            <p className="px-1 text-sm">{next}</p>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}

const Text = ({ children }: { children: ReactNode }) => (
  <p className="text-sm">{children}</p>
)

/** The front desk, which is as far as most people get. */
export function DoctorSheet({
  holder,
  now,
  answer,
  problem,
  onShow,
  onClose,
}: {
  holder: Holder
  now: number
  /** What they said, once you have been in. */
  answer: string | null
  problem: string | null
  onShow: () => void
  onClose: () => void
}) {
  const valid = isValid(holder.card, now)
  return (
    <Sheet title={DOCTOR} className={width} onClose={onClose}>
      <div className="grid gap-4">
        {answer ? (
          <Text>{answer}</Text>
        ) : (
          <>
            <HealthCard {...holder} now={now} />
            <Text>
              {valid
                ? holder.card.checked
                  ? '“Your card, please.” It is free with a valid one.'
                  : `“Your card, please.” It is free with a valid one, and the Kasse pays ${formatMoney(CHECKUP_BONUS)} for your check-up.`
                : `“This has expired.” If you need treatment, you pay ${formatMoney(PRIVATE_FEE)} yourself today. With a new card within the hour you get it back.`}
            </Text>
          </>
        )}
        <Problem>{problem}</Problem>
        <Button className={big} onClick={answer ? onClose : onShow}>
          {answer
            ? 'Thank you'
            : valid
              ? 'Show your card'
              : 'Go in without a valid card'}
        </Button>
      </div>
    </Sheet>
  )
}
