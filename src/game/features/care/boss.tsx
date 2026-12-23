import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../../../convex/_generated/api'
import { EXCUSES } from '../../../../convex/lib/care'
import type { ExcuseId } from '../../../../convex/lib/care'
import { SHIFTS } from '../../../../convex/lib/catalog'
import { Sheet } from '../../ui/sheet'
import type { FeatureGame } from '../feature'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

type Call = { shiftId: string; until: number; caught?: boolean }
type Answer = { believed: boolean; money: number; excuse: ExcuseId }

const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' })

const BELIEVED: Record<ExcuseId, string> = {
  lap: 'Do not move. That is an order.',
  stomach: 'Say no more. Please.',
  train: 'Again? Fine.',
  internet: 'See you at 18, then. Tomorrow.',
}
const CAUGHT: Record<ExcuseId, string> = {
  lap: 'I hear no snoring.',
  stomach: 'You do not eat fish.',
  train: 'You walk to work.',
  internet: 'Nobody has ever seen that technician.',
}

/** On the phone with work: they called, or you do. */
export function Boss({
  game,
  call,
  onLap,
  offUntil,
}: {
  game: FeatureGame
  call: Call | null
  /** The pet is on your lap, whatever you are about to say. */
  onLap: boolean
  offUntil: number | null | undefined
}) {
  const { run, close, pose, house } = game
  const come = useMutation(api.care.come)
  const excuse = useMutation(api.care.excuse)
  const hangUp = useMutation(api.care.hangUp)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const isFree = game.doing.state === 'free'
  const isOff = (offUntil ?? 0) > Date.now()
  const talks = Boolean(call ?? answer) || (isFree && onLap && !isOff)

  const latest = useRef(pose)
  latest.current = pose
  useEffect(() => {
    if (!talks) return
    // After the phone itself was put away, which ends in a pose as well.
    const timer = setTimeout(() => latest.current('phone'))
    return () => {
      clearTimeout(timer)
      latest.current(null)
    }
  }, [talks])

  const leave = () => {
    // Closing the window on someone who is talking is hanging up.
    if (call) void run(() => hangUp())
    close()
  }
  const say = (id: ExcuseId) =>
    void run(async () =>
      setAnswer({ ...(await excuse({ excuse: id })), excuse: id }),
    )
  const goToWork = async () => {
    if (await run(() => come())) close()
  }
  const shift = SHIFTS.find(({ id }) => id === call?.shiftId)

  if (answer?.believed)
    return (
      <Talk says={BELIEVED[answer.excuse]} onClose={close}>
        <p className="text-sm text-muted-foreground">
          Sick pay: {formatMoney(answer.money)}
        </p>
        <Choice onClick={close}>Get well soon</Choice>
      </Talk>
    )
  if (call?.caught || (answer && call))
    return (
      <Talk says={answer ? CAUGHT[answer.excuse] : 'Well?'} onClose={leave}>
        {shift && <Choice onClick={() => void goToWork()}>I am coming</Choice>}
        <Choice onClick={leave}>Hang up</Choice>
      </Talk>
    )
  if (answer)
    return (
      <Talk says={CAUGHT[answer.excuse]} onClose={close}>
        <Choice onClick={close}>Hang up</Choice>
      </Talk>
    )
  if (call && shift)
    return (
      <Talk says={`${shift.name}. Where are you?`} onClose={leave}>
        <Choice onClick={() => void goToWork()}>
          I am coming ({formatMoney(shift.pay)})
        </Choice>
        {EXCUSES.map(({ id, text }) => (
          <Choice key={id} onClick={() => say(id)}>
            {text(house.species)}
          </Choice>
        ))}
      </Talk>
    )
  if (isFree && onLap && !isOff)
    return (
      <Talk says="Yes?" onClose={close}>
        <Choice onClick={() => say('lap')}>
          I cannot come in. {EXCUSES[0].text(house.species)}
        </Choice>
      </Talk>
    )
  return (
    <Talk
      says={
        isOff
          ? `You are off until ${clock.format(offUntil!)}.`
          : isFree
            ? 'Nobody calls their boss without a reason.'
            : 'You are at work already.'
      }
      onClose={close}
    />
  )
}

function Talk({
  says,
  onClose,
  children,
}: {
  says: string
  onClose: () => void
  children?: ReactNode
}) {
  return (
    <Sheet
      title="The boss"
      className="mr-6 mb-6 w-80 rounded-[2.25rem] border-8 border-[#17191b] backdrop:bg-black/15"
      onClose={onClose}
    >
      <p
        role="status"
        className="mb-4 rounded-2xl rounded-bl-sm bg-muted px-4 py-3 text-base"
      >
        {says}
      </p>
      <div className="grid gap-2">{children}</div>
    </Sheet>
  )
}

const Choice = ({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) => (
  <Button
    variant="outline"
    className="h-auto min-h-11 justify-start px-4 py-2 text-left text-base whitespace-normal"
    onClick={onClick}
  >
    {children}
  </Button>
)
