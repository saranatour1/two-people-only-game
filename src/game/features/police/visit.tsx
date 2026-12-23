import type { Doc } from '../../../../convex/_generated/dataModel'
import {
  EXCUSES,
  MAX_EXCUSES,
  offenceRule,
} from '../../../../convex/lib/police'
import type { Visit } from '../../../../convex/lib/police'
import { Sheet } from '../../ui/sheet'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

/** What the officers say, depending on how it is going. */
function line(visit: Visit, suspectName: string | null) {
  if (visit.partner === 'told')
    return suspectName ? 'Thank you. Very detailed.' : 'We know everything now.'
  if (suspectName)
    return visit.partner === 'lied'
      ? `So who is that behind you?`
      : `Do you know ${suspectName}?`
  if (visit.failed >= MAX_EXCUSES) return 'That is enough.'
  if (visit.failed > 0) return 'Try that again.'
  return 'Can you explain this?'
}

const wide = 'h-12 w-full text-base'

/** The talk at the door. The server decides what they believe. */
export function VisitSheet({
  visit,
  suspectName,
  wallet,
  onTalk,
  onPay,
  onComeAlong,
  onCover,
  onGiveAway,
  onClose,
}: {
  visit: Visit
  /** Null if it is you they came for. */
  suspectName: string | null
  wallet: Doc<'households'>['wallet']
  onTalk: (excuse: string) => void
  onPay: () => void
  onComeAlong: () => void
  onCover: () => void
  onGiveAway: () => void
  onClose: () => void
}) {
  const canTalk =
    !suspectName && visit.partner !== 'told' && visit.failed < MAX_EXCUSES
  const texts = [...new Set(visit.kinds.map((kind) => offenceRule(kind).text))]
  return (
    <Sheet
      title="Police"
      className="w-[min(24rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <p aria-live="polite" className="text-lg">
        “{line(visit, suspectName)}”
      </p>
      <ul className="mt-2 mb-4 list-disc pl-5 text-sm text-muted-foreground">
        {texts.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <div className="grid gap-2">
        {canTalk &&
          EXCUSES.filter(({ id }) => visit.excuses.includes(id)).map(
            ({ id, text }) => (
              <Button
                key={id}
                variant="outline"
                className={wide}
                onClick={() => onTalk(id)}
              >
                “{text}”
              </Button>
            ),
          )}
        {suspectName && !visit.partner && (
          <>
            <Button variant="outline" className={wide} onClick={onCover}>
              “Never heard of them”
            </Button>
            <Button variant="outline" className={wide} onClick={onGiveAway}>
              “Second door, hiding”
            </Button>
          </>
        )}
        {wallet >= visit.fine ? (
          <Button className={wide} onClick={onPay}>
            Pay {formatMoney(visit.fine)}
          </Button>
        ) : (
          <p className="py-1 text-center text-sm">
            The fine is {formatMoney(visit.fine)}. You have{' '}
            {formatMoney(wallet)}.
          </p>
        )}
        {!suspectName && (
          <Button variant="destructive" className={wide} onClick={onComeAlong}>
            Go along
          </Button>
        )}
      </div>
    </Sheet>
  )
}
