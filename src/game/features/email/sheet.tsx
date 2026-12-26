import { useMutation } from 'convex/react'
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

function AddEmail({ onSent }: { onSent: (email: string) => void }) {
  const sendLink = useMutation(api.email.sendLink)
  const [problem, setProblem] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  async function submit(email: string) {
    if (isPending) return
    if (!email) return setProblem('Type your email first.')
    setProblem(null)
    setIsPending(true)
    try {
      const result = await sendLink({ email })
      if (result.status === 'sent') {
        keepSecret(result.browserSecret)
        return onSent(email)
      }
      setProblem(
        result.status === 'invalid'
          ? 'That does not look like an email.'
          : result.status === 'taken'
            ? 'Another player uses that email.'
            : `Too many tries. Wait ${Math.ceil(result.forMs / 60_000)} min.`,
      )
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
        const email = new FormData(event.currentTarget).get('email')
        void submit(String(email).trim())
      }}
    >
      <Field
        label="Your email"
        name="email"
        type="email"
        autoComplete="email"
        autoFocus
        onChange={() => setProblem(null)}
        error={problem}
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
