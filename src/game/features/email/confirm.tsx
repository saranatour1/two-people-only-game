import { useConvexAuth, useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { LinkPage, OneMoment, Outcome } from './link-page'
import { forgetSecret, readSecret } from './secret'

type Confirmed =
  | FunctionReturnType<typeof api.email.confirm>
  | 'incomplete'
  | 'signed-out'
  | 'other-browser'
  | 'failed'

const NEW_LINK = 'Get a new one in the game: press P and pick Email.'
const OUTCOMES: Record<Confirmed, { title: string; about: string }> = {
  confirmed: {
    title: 'Email confirmed',
    about: 'You can close this page and go back to your pet.',
  },
  expired: {
    title: 'This link is too old',
    about: `It worked for an hour, and only once. ${NEW_LINK}`,
  },
  'older-link': {
    title: 'There is a newer link',
    about: 'Open the last email we sent you.',
  },
  taken: {
    title: 'That email is taken',
    about: 'Another player confirmed it first.',
  },
  'other-player': {
    title: 'This link is for another player',
    about: 'Sign in as the player who asked for it, then open it again.',
  },
  incomplete: {
    title: 'This link is incomplete',
    about: 'Open it from the email again.',
  },
  'signed-out': {
    title: 'Sign in first',
    about: 'Sign in to the game in this browser, then open the link again.',
  },
  'other-browser': {
    title: 'This is another browser',
    about: `Open the link in the browser where you asked for it. ${NEW_LINK}`,
  },
  failed: {
    title: 'That did not work',
    about: 'Reload the page to try again.',
  },
}

export function ConfirmEmail({ code }: { code: string | undefined }) {
  return (
    <LinkPage>
      <Result code={code} />
    </LinkPage>
  )
}

function Result({ code }: { code: string | undefined }) {
  const result = useResult(code)
  return result ? <Outcome {...OUTCOMES[result]} /> : <OneMoment />
}

function useResult(code: string | undefined): Confirmed | null {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const confirm = useMutation(api.email.confirm)
  const [outcome, setOutcome] = useState<Confirmed | null>(null)
  const started = useRef(false)
  useEffect(() => {
    if (isLoading || started.current) return
    started.current = true
    const secret = readSecret()
    if (!code) return setOutcome('incomplete')
    if (!isAuthenticated) return setOutcome('signed-out')
    if (!secret) return setOutcome('other-browser')
    confirm({ emailCode: code, browserSecret: secret })
      .then((result) => {
        if (result === 'confirmed') forgetSecret()
        setOutcome(result)
      })
      .catch((error) => {
        console.error(error)
        setOutcome('failed')
      })
  }, [isLoading, isAuthenticated, code, confirm])
  return outcome
}
