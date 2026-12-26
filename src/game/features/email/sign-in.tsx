import { useSignInWithEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react'
import { Navigate } from '@tanstack/react-router'
import { ConvexError } from 'convex/values'
import { useEffect, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { NO_ACCOUNT } from '../../../../convex/lib/account'
import { rememberAccount } from '../../ui/entry'
import { forgetInvite, readInvite } from './invite'
import { LinkPage, OneMoment, Outcome } from './link-page'

type Problem = Extract<
  ReturnType<typeof useSignInWithEmailMagicLink>,
  { status: 'error' }
>['userError']

export function SignInWithLink({ code }: { code: string | undefined }) {
  return (
    <LinkPage>
      {code ? (
        <Result code={code} />
      ) : (
        <Outcome
          title="This link is incomplete"
          about="Open it from the email again."
        />
      )}
    </LinkPage>
  )
}

function Result({ code }: { code: string }) {
  const state = useSignInWithEmailMagicLink(api.auth, { emailCode: code })
  const [join] = useState(readInvite)
  const isIn = state.status === 'complete'
  useEffect(() => {
    if (!isIn) return
    rememberAccount()
    forgetInvite()
  }, [isIn])
  if (isIn) return <Navigate to="/" search={join ? { join } : {}} replace />
  if (state.status === 'loading') return <OneMoment />
  return (
    <Outcome
      {...describe(state.userError)}
      href={join ? `/?join=${encodeURIComponent(join)}` : '/'}
    />
  )
}

function describe(problem: Problem) {
  switch (problem.error) {
    case 'MISSING_SECRET':
      return {
        title: 'This link does not work here',
        about: 'It works once, and only in the browser where you asked for it.',
      }
    case 'INVALID_CHALLENGE':
      return {
        title: 'This link is too old',
        about: 'It worked for 10 minutes, and only once. Ask for a new one.',
      }
    case 'INCORRECT_CODE':
      return {
        title: 'There is a newer link',
        about: 'Open the last email we sent you.',
      }
    case 'OTHER_ERROR':
      if (
        problem.cause instanceof ConvexError &&
        problem.cause.data === NO_ACCOUNT
      )
        return {
          title: 'No account has this email',
          about:
            'Sign in with your username. Then press P, pick Email and confirm it.',
        }
      console.error(problem.cause)
      return {
        title: 'That did not work',
        about: 'Reload the page to try again.',
      }
  }
}
