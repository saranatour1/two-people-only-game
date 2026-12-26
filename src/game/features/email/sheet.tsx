import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { Field } from '../../ui/entry'
import { Paws } from '../../ui/paws'
import { Sheet } from '../../ui/sheet'
import { keepSecret } from './secret'
import { Button } from '~/components/ui/button'

export function EmailSheet({
  confirmed,
  asks = false,
  onClose,
}: {
  confirmed: string | null
  asks?: boolean
  onClose: () => void
}) {
  const [sentTo, setSentTo] = useState<string | null>(null)
  return (
    <Sheet
      title={
        confirmed
          ? 'Your email'
          : sentTo
            ? 'Look in your inbox'
            : asks
              ? 'Add your email'
              : 'Email'
      }
      className="w-[min(22rem,calc(100vw-2rem))]"
      closesOutside={!asks}
      onClose={onClose}
    >
      {confirmed ? (
        <p className="text-sm">
          <strong className="break-all">{confirmed}</strong> is confirmed. You
          can sign in with a link we send there.
        </p>
      ) : sentTo ? (
        <div className="grid gap-4">
          <p className="text-sm">
            We sent a link to <strong className="break-all">{sentTo}</strong>.
            Open it in this browser within an hour.
          </p>
          <Button
            variant="outline"
            className="h-11"
            onClick={() => setSentTo(null)}
          >
            Use another address
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          {asks && (
            <p className="text-sm">
              You can then sign in with a link, without your password.
            </p>
          )}
          <AddEmail onSent={setSentTo} />
          {asks && (
            <Button variant="outline" className="h-11" onClick={onClose}>
              Not now
            </Button>
          )}
        </div>
      )}
    </Sheet>
  )
}

type Problem = { field: 'email' | 'password'; text: string }

function describe(
  refused: Exclude<
    FunctionReturnType<typeof api.email.sendLink>,
    { status: 'sent' }
  >,
): Problem {
  switch (refused.status) {
    case 'invalid':
      return { field: 'email', text: 'That does not look like an email.' }
    case 'taken':
      return { field: 'email', text: 'Another player uses that email.' }
    case 'wrong':
      return { field: 'password', text: 'That is not your password.' }
    case 'wait':
      return {
        field: 'password',
        text: `Too many tries. Wait ${Math.ceil(refused.forMs / 60_000)} min.`,
      }
  }
}

function AddEmail({ onSent }: { onSent: (email: string) => void }) {
  const sendLink = useMutation(api.email.sendLink)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [isPending, setIsPending] = useState(false)

  async function submit(email: string, password: string) {
    if (isPending) return
    if (!email)
      return setProblem({ field: 'email', text: 'Type your email first.' })
    if (!password)
      return setProblem({
        field: 'password',
        text: 'Type your password first.',
      })
    setProblem(null)
    setIsPending(true)
    try {
      const result = await sendLink({ email, password })
      if (result.status === 'sent') {
        keepSecret(result.browserSecret)
        return onSent(email)
      }
      setProblem(describe(result))
    } catch (error) {
      console.error(error)
      setProblem({ field: 'password', text: 'That did not work. Try again.' })
    }
    setIsPending(false)
  }

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        void submit(
          String(form.get('email')).trim(),
          String(form.get('password')),
        )
      }}
    >
      <Field
        label="Your email"
        name="email"
        type="email"
        autoComplete="email"
        data-first
        onChange={() => setProblem(null)}
        error={problem?.field === 'email' ? problem.text : null}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        onChange={() => setProblem(null)}
        error={problem?.field === 'password' ? problem.text : null}
      />
      <Button
        type="submit"
        className="h-11"
        aria-label={isPending ? 'One moment' : undefined}
      >
        {isPending ? <Paws className="size-auto h-6" /> : 'Send me a link'}
      </Button>
    </form>
  )
}
