import { useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../../../convex/_generated/api'
import { EXCUSES, FINE } from '../../../../convex/lib/care'
import type { ExcuseId } from '../../../../convex/lib/care'
import { MAX_PLAYERS, SHIFTS } from '../../../../convex/lib/catalog'
import { Sheet } from '../../ui/sheet'
import { usePay } from '../family/use-pay'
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
  triedUntil,
}: {
  game: FeatureGame
  call: Call | null
  /** The pet is on your lap, whatever you are about to say. */
  onLap: boolean
  offUntil: number
  /** Called without luck. The boss does not pick up before then. */
  triedUntil: number
}) {
  const { run, close, pose, house } = game
  const come = useMutation(api.care.come)
  const excuse = useMutation(api.care.excuse)
  const hangUp = useMutation(api.care.hangUp)
  const payOf = usePay(house)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const isFree = game.doing.state === 'free'
  const [refusal, setRefusal] = useState<string | null>(null)
  const isOff = offUntil > Date.now()
  const waits = triedUntil > Date.now()
  const isAlone = house.players.length < MAX_PLAYERS
  const canCall = isFree && onLap && !isOff && !waits && !isAlone
  const talks = Boolean(call ?? answer) || canCall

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
  /** The note of the game is behind this sheet, so it says it here as well. */
  const ask = (move: () => Promise<unknown>) => {
    setRefusal(null)
    return run(async () => {
      try {
        await move()
      } catch (error) {
        setRefusal(
          error instanceof ConvexError && typeof error.data === 'string'
            ? error.data
            : 'The line is bad. Try again.',
        )
        throw error
      }
    })
  }
  const say = (id: ExcuseId) =>
    void ask(async () =>
      setAnswer({ ...(await excuse({ excuse: id })), excuse: id }),
    )
  const goToWork = async () => {
    if (await ask(() => come())) close()
  }
  const fine = Math.min(FINE, house.wallet)
  const shift = SHIFTS.find(({ id }) => id === call?.shiftId)

  if (answer?.believed)
    return (
      <Talk says={BELIEVED[answer.excuse]} onClose={close}>
        <p className="text-sm text-muted-foreground">
          Sick pay: {formatMoney(answer.money)}
        </p>
        <Choice onClick={close}>Thank you</Choice>
      </Talk>
    )
  if (call?.caught || (answer && call))
    return (
      <Talk
        says={answer ? CAUGHT[answer.excuse] : 'Well?'}
        refusal={refusal}
        onClose={leave}
      >
        {shift && isFree && (
          <Choice onClick={() => void goToWork()}>
            I am coming ({formatMoney(payOf(shift.pay))})
          </Choice>
        )}
        <Choice onClick={leave}>
          Hang up
          {fine > 0 && ` (${formatMoney(-fine)})`}
        </Choice>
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
      <Talk
        says={`${shift.name}. Where are you?`}
        refusal={refusal}
        onClose={leave}
      >
        {isFree ? (
          <>
            <Choice onClick={() => void goToWork()}>
              I am coming ({formatMoney(payOf(shift.pay))})
            </Choice>
            {EXCUSES.map(({ id, text }) => (
              <Choice key={id} onClick={() => say(id)}>
                {text(house.species)}
              </Choice>
            ))}
          </>
        ) : (
          <Choice onClick={leave}>Hang up</Choice>
        )}
      </Talk>
    )
  if (canCall)
    return (
      <Talk says="Yes?" refusal={refusal} onClose={close}>
        <Choice onClick={() => say('lap')}>
          I cannot come in. {EXCUSES[0].text(house.species)}
        </Choice>
      </Talk>
    )
  return (
    <Talk
      says={
        isOff
          ? `You are off until ${clock.format(offUntil)}.`
          : isAlone
            ? 'Jobs need two of you. Invite someone.'
            : game.doing.state === 'work'
              ? 'You are at work already.'
              : waits
                ? `I have heard enough. Call again after ${clock.format(triedUntil)}.`
                : 'Nobody calls their boss without a reason.'
      }
      onClose={close}
    />
  )
}

function Talk({
  says,
  refusal,
  onClose,
  children,
}: {
  says: string
  /** Why the last thing you said did not go through. */
  refusal?: string | null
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
      {refusal && (
        <p role="alert" className="mb-3 px-1 text-sm">
          {refusal}
        </p>
      )}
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
