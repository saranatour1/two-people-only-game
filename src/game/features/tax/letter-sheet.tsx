import { useMutation } from 'convex/react'
import { cn } from 'cn'
import { api } from '../../../../convex/_generated/api'
import {
  GUESSED_RETURN_FEE,
  FINE_PER_STRUCK_CLAIM,
  verdictOf,
} from '../../../../convex/lib/tax'
import { Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import { Row } from './sums'
import type { Sent } from './types'
import { Button } from '~/components/ui/button'
import { formatMoney, formatSignedMoney } from '~/lib/format'

/** What they made of it. In real life it is longer, and says less. */
export function LetterSheet({
  sent,
  onClose,
}: {
  sent: Sent
  onClose: () => void
}) {
  const open = useMutation(api.tax.open)
  const { problem, run } = useAction()
  const { base, claims, guessed } = sent
  const { refund, off, byRate, work } = verdictOf(sent)
  const struck = claims.filter((claim) => claim.struck)
  // The flat rate stands for everything for work that was believed.
  const isCounted = ({ pile, struck: isStruck }: (typeof claims)[number]) =>
    !byRate || isStruck || pile !== 'work'
  return (
    <Sheet
      title={`Steuerbescheid, year ${sent.year}`}
      className="w-[min(30rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <div className="grid gap-4">
        <p className="text-sm">
          {guessed
            ? 'Since we did not hear from you, we have estimated your income. You seem to own a boat.'
            : struck.length > 0
              ? 'We have read your tax return. We have read it to each other, too.'
              : 'We have read your tax return. We regret to inform you that it is correct.'}
        </p>
        <dl className="grid gap-1.5 text-sm">
          <Row name="You have paid" sum={formatMoney(base.paid)} />
          <Row
            name={
              sent.together ? 'Tax on your wages, married' : 'Tax on your wages'
            }
            sum={formatMoney(base.owed)}
          />
          {claims.filter(isCounted).map((claim) => (
            <Row
              key={claim.id}
              name={claim.what}
              sum={
                claim.struck
                  ? `not believed, −${formatMoney(FINE_PER_STRUCK_CLAIM)}`
                  : formatMoney(claim.amount)
              }
              isStruck={claim.struck}
              isSmall
            />
          ))}
          {byRate && (
            <Row name="Flat rate for work" sum={formatMoney(work)} isSmall />
          )}
          {off > 0 && (
            <Row name="A quarter of that comes back" sum={formatMoney(off)} />
          )}
          {guessed && (
            <Row
              name="For the guessing"
              sum={formatMoney(GUESSED_RETURN_FEE)}
            />
          )}
        </dl>
        <p
          className={cn(
            'flex items-baseline justify-between rounded-xl px-4 py-3 text-lg font-semibold',
            refund < 0 ? 'bg-destructive/10 text-destructive' : 'bg-accent',
          )}
        >
          {refund < 0 ? 'You owe us' : 'We owe you'}
          <span className="text-2xl tabular-nums">
            {formatMoney(Math.abs(refund))}
          </span>
        </p>
        <Button
          className="h-12 text-base"
          onClick={async () => {
            if (await run(() => open({ id: sent.id }))) onClose()
          }}
        >
          {refund > 0
            ? `Take it, ${formatSignedMoney(refund)}`
            : refund < 0
              ? 'Pay, and say something quietly'
              : 'Frame it'}
        </Button>
        <p role="status" className="text-sm font-medium empty:hidden">
          {problem}
        </p>
      </div>
    </Sheet>
  )
}
