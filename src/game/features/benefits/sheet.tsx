import { useMutation } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import {
  FORMS,
  daysDue,
  isOpenAgain,
  refusalOf,
} from '../../../../convex/lib/benefits'
import type { FormId, Paper } from '../../../../convex/lib/benefits'
import type { House } from '../../types'
import { Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import { Button } from '~/components/ui/button'
import { formatLeft, formatMoney, formatStamp } from '~/lib/format'

/** Every form there is. In real life there are more. */
export function BenefitsSheet({
  house,
  papers,
  childSince,
  due,
  now,
  onClose,
}: {
  house: House
  papers: Record<string, Paper | undefined>
  childSince: number | null
  due: number
  now: number
  onClose: () => void
}) {
  const fetchMoney = useMutation(api.benefits.fetchMoney)
  const { problem, run } = useAction()
  return (
    <Sheet
      title="Money from the state"
      aside={
        <p className="text-xl font-semibold tabular-nums">
          {formatMoney(house.wallet)}
        </p>
      }
      className="w-[min(36rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {due > 0 && (
        <Button
          className="mb-3 h-12 w-full text-base"
          onClick={() => void run(() => fetchMoney())}
        >
          Collect {formatMoney(due)}
        </Button>
      )}
      <ul className="grid gap-2">
        {FORMS.map(({ id, name, english, needs, perDay }) => {
          const paper = papers[id]
          const isOpen = isOpenAgain(paper, now)
          const refusal = isOpen
            ? refusalOf(id, { wallet: house.wallet, childSince, now })
            : null
          return (
            <li
              key={id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-muted px-4 py-3"
            >
              <div className="mr-auto min-w-52 flex-1">
                <p className="font-semibold">
                  {name} <span className="text-sm font-normal">{english}</span>
                </p>
                <p className="text-sm">
                  {isOpen ? (
                    (refusal ?? needs)
                  ) : (
                    <Answer paper={paper!} now={now} />
                  )}
                </p>
              </div>
              <p className="font-semibold tabular-nums">
                {formatMoney(perDay)} a day
              </p>
              {isOpen ? (
                !refusal && <Send id={id} run={run} />
              ) : paper?.state === 'refused' ? (
                <ObjectTo id={id} run={run} />
              ) : null}
            </li>
          )
        })}
      </ul>
      <p role="status" className="mt-3 text-sm font-medium empty:hidden">
        {problem}
      </p>
    </Sheet>
  )
}

type Run = ReturnType<typeof useAction>['run']

function Send({ id, run }: { id: FormId; run: Run }) {
  const apply = useMutation(api.benefits.apply)
  return (
    <Button
      className="h-10"
      onClick={() => void run(() => apply({ form: id }))}
    >
      Apply
    </Button>
  )
}

function ObjectTo({ id, run }: { id: FormId; run: Run }) {
  const objectTo = useMutation(api.benefits.objectTo)
  return (
    <Button
      className="h-10"
      onClick={() => void run(() => objectTo({ form: id }))}
    >
      Object
    </Button>
  )
}

function Answer({ paper, now }: { paper: Paper; now: number }) {
  if (paper.state === 'refused') return <>Refused. {paper.reason}</>
  if (paper.state === 'sent')
    return (
      <>
        {paper.objected ? 'They read it again. ' : 'They are reading it. '}
        <span className="tabular-nums">{formatLeft(paper.answerAt - now)}</span>
      </>
    )
  return daysDue(paper, now) > 0 || paper.nextAt === undefined ? (
    <>Approved.</>
  ) : paper.endsAt !== undefined && paper.nextAt >= paper.endsAt ? (
    <>Approved, and all paid out.</>
  ) : (
    <>Approved. More on {formatStamp(paper.nextAt)}.</>
  )
}
