import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { questionOf } from '../../../../convex/lib/tax'
import { Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import type { FeatureGame } from '../feature'
import { QuastFace } from './quast'
import type { Sent } from './types'
import { Button } from '~/components/ui/button'

/**
 * She asks both of you the same thing. The answers are in another order for
 * your partner, so that “the first one” is not a plan.
 */
export function QuestionSheet({
  game,
  sent,
  question,
}: {
  game: FeatureGame
  sent: Sent
  question: NonNullable<Sent['question']>
}) {
  const answer = useMutation(api.tax.answer)
  const lookAtPet = useMutation(api.tax.lookAtPet)
  const { problem, run } = useAction()
  const [hint, setHint] = useState<{ index: number; says: string } | null>(null)
  const { index } = question

  // Both players see how the last answer went, whoever gave it.
  const struck = sent.claims.filter((claim) => claim.struck).length
  const last = useRef({ index, struck })
  const [went, setWent] = useState<string | null>(null)
  useEffect(() => {
    if (last.current.index !== index)
      setWent(
        struck > last.current.struck
          ? 'That was not the same story. She writes something down.'
          : 'The same story, twice. She looks almost disappointed.',
      )
    last.current = { index, struck }
  }, [index, struck])

  const { partner, house, me, outfit } = game
  const isAround = Boolean(partner?.online && partner.doing.state === 'free')
  const iSaid = question.said.includes(me._id)
  const theySaid = question.said.some((id) => id !== me._id)
  const waiting = iSaid && isAround
  const { asks, answers } = questionOf({ id: question.id, pet: 0 })
  const about = sent.claims.find(({ id }) => id === question.claim)?.what ?? ''
  const fill = (text: string) =>
    text
      .replaceAll('{what}', () => about)
      .replaceAll('{pet}', () => house.petName)
  const order = answers.map(
    (_, place) => (place + index + outfit) % answers.length,
  )

  return (
    <Sheet
      title="Frau Quast, Finanzamt"
      aside={
        <p className="text-sm tabular-nums">
          {index + 1} of {question.of}
        </p>
      }
      className="w-[min(30rem,calc(100vw-2rem))]"
      onClose={game.close}
    >
      <div className="grid gap-4">
        <div className="flex items-center gap-4">
          <QuastFace brow={2} className="size-24 shrink-0" />
          <p className="text-lg leading-snug font-semibold text-balance">
            {fill(asks)}
          </p>
        </div>
        {!waiting && (
          <div className="grid gap-3">
            {order.map((says) => (
              <Button
                key={says}
                variant="secondary"
                className="h-auto min-h-12 justify-start px-4 py-2 text-left text-base whitespace-normal"
                onClick={() => void run(() => answer({ index, says }))}
              >
                {fill(answers[says].says)}
              </Button>
            ))}
          </div>
        )}
        <p role="status" className="text-sm font-medium">
          {problem ??
            (hint?.index === index
              ? hint.says
              : waiting
                ? `Now ${partner!.name} has to say the same. You look at something, very hard.`
                : theySaid
                  ? `${(question.hint ?? '').replaceAll('{who}', () => partner?.name ?? 'Your partner')} Say the same.`
                  : isAround
                    ? `${went ? `${went} ` : ''}She asks you both. It has to be the same answer.`
                    : `${went ? `${went} ` : ''}Nobody can back you up but ${house.petName}.`)}
        </p>
        {!isAround && !theySaid && (
          <Button
            variant="outline"
            className="h-10 justify-self-start"
            onClick={() =>
              void run(async () =>
                setHint({ index, says: await lookAtPet({ index }) }),
              )
            }
          >
            Look at {house.petName}
          </Button>
        )}
      </div>
    </Sheet>
  )
}
