import { useSendEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react'
import { useState } from 'react'
import { api } from '../../../convex/_generated/api'
import { keepInvite } from '../features/email/invite'
import { Card, OneField } from './entry'
import { Button } from '~/components/ui/button'

export function EmailSignIn({ onClose }: { onClose: () => void }) {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  async function send(email: string) {
    if (pending) return
    setProblem(null)
    const result = await sendMagicLink({ email })
    if (result.success) {
      keepInvite()
      return setSentTo(email)
    }
    const { userError } = result
    switch (userError.error) {
      case 'INVALID_EMAIL':
        return setProblem('That does not look like an email.')
      case 'RATE_LIMITED':
        return setProblem(
          `Too many tries. Wait ${Math.ceil(userError.retryAfterMs / 60_000)} min.`,
        )
      case 'OTHER_ERROR':
        console.error(userError.cause)
        return setProblem('That did not work. Try again.')
    }
  }

  if (sentTo)
    return (
      <Card title="Look in your inbox">
        <p className="leading-snug">
          If you confirmed <strong className="break-all">{sentTo}</strong> in
          the game, we sent a link there. Open it in this browser within 10
          minutes.
        </p>
        <Button
          variant="link"
          className="h-9 justify-self-start px-0"
          onClick={() => setSentTo(null)}
        >
          Use another address
        </Button>
      </Card>
    )
  return (
    <OneField
      title="Sign in by email"
      label="Email you confirmed in the game"
      button="Send me a link"
      empty="Type your email first."
      type="email"
      autoComplete="email"
      pending={pending}
      problem={problem}
      onSubmit={(email) => void send(email)}
      onClose={onClose}
    />
  )
}
