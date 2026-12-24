import { useState } from 'react'
import { EXAM, LICENCE_FEE } from '../../../../convex/lib/fishing'
import { formatMoney } from '~/lib/format'
import { BarButton } from '../../ui/bar-button'

const noAnswers = () => EXAM.map(() => -1)

/** Your fishing licence, the test for it, and your partner without one. */
export function Licence({
  isYours,
  hasPolice,
  poacher,
  problem,
  onTest,
  onReport,
}: {
  isYours: boolean
  /** Whether anybody would come for that. */
  hasPolice: boolean
  /** The name of your partner, while they fish without a licence. */
  poacher: string | null
  problem: string | null
  /** The answer that is wrong, null for a pass, undefined if it went wrong. */
  onTest: (answers: ReadonlyArray<number>) => Promise<number | null | undefined>
  onReport: () => void
}) {
  const [answers, setAnswers] = useState<ReadonlyArray<number> | null>(null)
  const [says, setSays] = useState<string | null>(null)
  const handIn = async (answers: ReadonlyArray<number>) => {
    const open = answers.indexOf(-1)
    if (open >= 0) {
      setSays(`Question ${open + 1} has no answer yet.`)
      return
    }
    const wrong = await onTest(answers)
    if (typeof wrong === 'number')
      setSays(`Question ${wrong + 1} is wrong. Try again.`)
  }
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-lg font-black">Licence</h3>
      <div className="grid gap-3">
        <div className="rounded-xl bg-muted px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-48 flex-1 text-sm leading-snug">
              {isYours
                ? 'You have one, and it is good for life. Nobody asks for the photo.'
                : hasPolice
                  ? 'You have none. You can fish anyway, but if somebody minds, they call the police.'
                  : 'You have none. You can fish anyway, and so far nobody minds.'}
            </p>
            {isYours ? (
              <p className="text-sm font-bold">Yours</p>
            ) : (
              !answers && (
                <BarButton strong onClick={() => setAnswers(noAnswers())}>
                  Take the test
                </BarButton>
              )
            )}
          </div>
          {!isYours && answers && (
            <div className="mt-4 grid gap-4">
              {EXAM.map(({ asks, options }, question) => (
                <fieldset key={asks}>
                  <legend className="mb-1.5 text-sm font-bold">
                    {question + 1}. {asks}
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {options.map((option, index) => (
                      <label
                        key={option}
                        className="flex min-h-10 cursor-pointer items-center rounded-lg border-2 border-foreground bg-white px-3 text-sm font-medium has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-ring"
                      >
                        <input
                          type="radio"
                          className="sr-only"
                          name={`exam-${question}`}
                          checked={answers[question] === index}
                          onChange={() => {
                            setSays(null)
                            setAnswers(
                              answers.map((one, at) =>
                                at === question ? index : one,
                              ),
                            )
                          }}
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <div className="flex flex-wrap items-center gap-3">
                <p role="status" className="min-w-40 flex-1 text-sm font-bold">
                  {problem ?? says}
                </p>
                <BarButton strong onClick={() => void handIn(answers)}>
                  Hand it in, {formatMoney(LICENCE_FEE)}
                </BarButton>
              </div>
            </div>
          )}
        </div>
        {poacher && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-muted px-3.5 py-3">
            <p className="min-w-48 flex-1 text-sm leading-snug">
              {poacher} is at the river right now, without a licence. Nobody
              would find out that it was you.
            </p>
            <BarButton onClick={onReport}>Call the police</BarButton>
          </div>
        )}
      </div>
    </section>
  )
}
