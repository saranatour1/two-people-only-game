import { useMutation } from 'convex/react'
import { useQuery } from '../use-query'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useRef, useState } from 'react'
import { api, authApi } from '~/lib/api'
import { isAlreadyHere, makePasskey, wasCancelled } from '../passkeys'
import { Field } from './entry'
import { Paws } from './paws'
import { Sheet } from './sheet'
import { Button } from '~/components/ui/button'
import { formatStamp } from '~/lib/format'

type Passkey = FunctionReturnType<typeof api.passkeys.mine>[number]
type Step = { does: 'list' } | { does: 'add' } | { does: 'remove'; it: Passkey }

const nameOf = ({ name }: Passkey) => name ?? 'Passkey'
const addedOn = ({ addedAt }: Passkey) => `Added ${formatStamp(addedAt)}`

export function PasskeysSheet({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>({ does: 'list' })
  const backToList = () => setStep({ does: 'list' })
  return (
    <Sheet
      title={
        step.does === 'add'
          ? 'Add a passkey'
          : step.does === 'remove'
            ? `Remove ${nameOf(step.it)}?`
            : 'Passkeys'
      }
      className="w-[min(22rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {step.does === 'list' && (
        <PasskeyList
          onAdd={() => setStep({ does: 'add' })}
          onRemove={(it) => setStep({ does: 'remove', it })}
        />
      )}
      {step.does === 'add' && <AddPasskey onDone={backToList} />}
      {step.does === 'remove' && (
        <RemovePasskey passkey={step.it} onDone={backToList} />
      )}
    </Sheet>
  )
}

function PasskeyList({
  onAdd,
  onRemove,
}: {
  onAdd: () => void
  onRemove: (passkey: Passkey) => void
}) {
  const passkeys = useQuery(api.passkeys.mine)
  if (!passkeys) return <Paws className="mx-auto h-24 w-auto" />
  return (
    <div className="grid gap-4">
      {passkeys.length === 0 ? (
        <p className="text-sm">
          Sign in with your fingerprint, face or screen lock, without typing
          your password.
        </p>
      ) : (
        <ul className="grid gap-3">
          {passkeys.map((passkey) => (
            <li
              key={passkey.passkeyId}
              className="flex items-center justify-between gap-3"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {nameOf(passkey)}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {addedOn(passkey)}
                </span>
              </span>
              <Button
                variant="outline"
                className="h-11 px-4"
                aria-label={`Remove ${nameOf(passkey)}, ${addedOn(passkey)}`}
                onClick={() => onRemove(passkey)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button autoFocus className="h-11" onClick={onAdd}>
        Add a passkey
      </Button>
    </div>
  )
}

function AddPasskey({ onDone }: { onDone: () => void }) {
  const startAdding = useMutation(api.passkeys.startAdding)
  const finishAdding = useMutation(authApi.finishAddPasskey)
  return (
    <WithPassword
      button="Add passkey"
      onDone={onDone}
      submit={async (password, signal) => {
        const start = await startAdding({ password })
        if (start.status !== 'ready') return refusal(start)
        try {
          const added = await finishAdding({
            response: await makePasskey(start, signal),
          })
          if (added.success) return null
          return added.userError.error === 'TOO_MANY_PASSKEYS'
            ? 'You have too many passkeys. Remove one first.'
            : 'That did not work. Try again.'
        } catch (error) {
          if (wasCancelled(error)) return 'No passkey was added. Try again.'
          if (isAlreadyHere(error)) return 'This device already has a passkey.'
          throw error
        }
      }}
    />
  )
}

function RemovePasskey({
  passkey,
  onDone,
}: {
  passkey: Passkey
  onDone: () => void
}) {
  const remove = useMutation(api.passkeys.remove)
  return (
    <WithPassword
      intro={addedOn(passkey)}
      button="Remove passkey"
      isDestructive
      onDone={onDone}
      submit={async (password) => {
        const result = await remove({
          password,
          passkeyId: passkey.passkeyId,
        })
        return result.status === 'removed' ? null : refusal(result)
      }}
    />
  )
}

const refusal = (
  refused: { status: 'wrong' } | { status: 'wait'; forMs: number },
) =>
  refused.status === 'wrong'
    ? 'That is not your password.'
    : `Wait ${Math.ceil(refused.forMs / 1_000)} seconds, then try again.`

function WithPassword({
  intro,
  button,
  isDestructive = false,
  submit,
  onDone,
}: {
  intro?: string
  button: string
  isDestructive?: boolean
  submit: (password: string, signal: AbortSignal) => Promise<string | null>
  onDone: () => void
}) {
  const [problem, setProblem] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)
  const closing = useRef(new AbortController())
  useEffect(() => {
    const controller = new AbortController()
    closing.current = controller
    return () => controller.abort()
  }, [])

  async function send(password: string) {
    if (isPending) return
    const { signal } = closing.current
    if (!password) return setProblem('Type your password first.')
    setProblem(null)
    setIsPending(true)
    try {
      const refused = await submit(password, signal)
      if (signal.aborted) return
      if (refused === null) return onDone()
      setProblem(refused)
    } catch (error) {
      console.error(error)
      setProblem('That did not work. Try again.')
    }
    setIsPending(false)
  }

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void send(String(new FormData(event.currentTarget).get('password')))
      }}
    >
      {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        autoFocus
        onChange={() => setProblem(null)}
        error={problem}
      />
      <Button
        type="submit"
        variant={isDestructive ? 'destructive' : 'default'}
        className="h-11"
        aria-label={isPending ? 'One moment' : undefined}
      >
        {isPending ? <Paws className="size-auto h-6" /> : button}
      </Button>
      <Button
        variant="link"
        className="h-9 justify-self-start px-0"
        onClick={onDone}
      >
        Back
      </Button>
    </form>
  )
}
