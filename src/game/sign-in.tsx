import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from '@convex-dev/auth/methods/username-password/react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../../convex/_generated/api'
import { DoorCard } from './door-card'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

type SignUpResult = Awaited<
  ReturnType<ReturnType<typeof useSignUpWithUsernamePassword>['signUp']>
>
type SignInResult = Awaited<
  ReturnType<ReturnType<typeof useSignInWithUsernamePassword>['signIn']>
>
type UserError = Exclude<
  SignUpResult | SignInResult,
  { status: 'complete' }
>['userError']

export function SignIn() {
  const [isNew, setIsNew] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth)
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth)
  const pending = signingUp || signingIn

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError(null)
    const form = new FormData(event.currentTarget)
    const credentials = {
      username: String(form.get('username')),
      password: String(form.get('password')),
    }
    const result = isNew ? await signUp(credentials) : await signIn(credentials)
    if (result.status !== 'complete') setError(describe(result.userError))
  }

  return (
    <DoorCard title="Two people, one cat">
      <p className="text-muted-foreground">
        Adopt a cat with someone. Work, shop, and go broke together finding out
        what it likes.
      </p>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            name="username"
            autoComplete="username"
            required
            className="h-10"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            required
            className="h-10"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="h-10">
          {pending ? 'One moment…' : isNew ? 'Create account' : 'Sign in'}
        </Button>
      </form>
      <Button
        variant="link"
        className="justify-self-start px-0"
        onClick={() => {
          setIsNew(!isNew)
          setError(null)
        }}
      >
        {isNew ? 'I already have an account' : 'I need an account'}
      </Button>
    </DoorCard>
  )
}

function describe(error: UserError): string {
  switch (error.error) {
    case 'USERNAME_TAKEN':
      return 'That username is taken.'
    case 'USERNAME_TOO_SHORT':
      return `Use at least ${error.minimumLength} characters for the username.`
    case 'USERNAME_TOO_LONG':
      return `Use at most ${error.maximumLength} characters for the username.`
    case 'USERNAME_HAS_SURROUNDING_WHITESPACE':
      return 'Remove the space at the start or end of the username.'
    case 'USERNAME_HAS_INVALID_CHARACTERS':
      return 'That username has characters that are not allowed.'
    case 'PASSWORD_TOO_SHORT':
      return `Use at least ${error.minimumLength} characters for the password.`
    case 'PASSWORD_TOO_LONG':
      return `Use at most ${error.maximumLength} characters for the password.`
    case 'PASSWORD_HAS_SURROUNDING_WHITESPACE':
      return 'Remove the space at the start or end of the password.'
    case 'PASSWORD_TOO_COMMON':
      return 'That password is too common. Pick another one.'
    default:
      return 'That did not work. Check your username and password.'
  }
}
