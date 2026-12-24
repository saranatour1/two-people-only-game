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
  isAtPond,
  problem,
  onTest,
  onReport,
}: {
  isYours: boolean
  /** Whether anybody would come for that. */
  hasPolice: boolean
  /** The name of your partner, while they fish where they may not. */
  poacher: string | null
  isAtPond: boolean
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
                ? 'You have one, and it is good for life. It does not count at the Tiergarten pond.'
                : `You have none. You can fish anyway, but a warden with a dachshund walks along the water. Pack up before he gets to you. The first time he only asks. After that he ${hasPolice ? 'calls the police' : 'wants money'}, and the dachshund eats your fish.`}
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
              {poacher} is{' '}
              {isAtPond ? 'at the Tiergarten pond' : 'at the river'} right now,{' '}
              {isAtPond ? 'next to the sign' : 'without a licence'}. Nobody
              would find out that it was you.
            </p>
            <BarButton onClick={onReport}>Call the police</BarButton>
          </div>
        )}
      </div>
    </section>
  )
}
