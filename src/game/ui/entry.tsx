import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from '@convex-dev/auth/methods/username-password/react'
import { isRateLimitError } from '@convex-dev/rate-limiter'
import { useAuthActions } from '@convex-dev/auth/react'
import { useMutation, useQuery } from 'convex/react'
import { useId, useState } from 'react'
import type { ComponentProps, FormEvent, ReactNode } from 'react'
import { api } from '../../../convex/_generated/api'
import {
  canUsePasskeys,
  forgetPasskey,
  pickPasskey,
  wasCancelled,
} from '../passkeys'
import { EmailSignIn } from './email-sign-in'
import { Paws } from './paws'
import { asset } from '~/assets'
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

export function Card({
  title,
  about,
  children,
}: {
  title: string
  about?: string | null
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="absolute top-1/2 left-[max(1rem,5vw)] z-20 grid max-h-[calc(100dvh-2rem)] w-[min(22.5rem,calc(100vw-2rem))] -translate-y-1/2 gap-5 overflow-y-auto rounded-3xl bg-card p-7 text-card-foreground shadow-2xl"
    >
      <h1 className="text-[2rem] leading-[1.05] font-black tracking-tight text-balance">
        {title}
      </h1>
      {about && <p className="-mt-2 leading-snug">{about}</p>}
      {children}
    </section>
  )
}

export function Field({
  label,
  hint,
  error,
  ...input
}: {
  label: string
  hint?: string
  error?: string | null
} & ComponentProps<'input'>) {
  const id = useId()
  const notes = [hint && `${id}-hint`, error && `${id}-note`]
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {hint && (
        <p
          id={`${id}-hint`}
          className="text-sm leading-snug text-muted-foreground"
        >
          {hint}
        </p>
      )}
      <Input
        id={id}
        className="h-12 text-base md:text-base"
        aria-invalid={error ? true : undefined}
        aria-describedby={notes.filter(Boolean).join(' ') || undefined}
        {...input}
      />
      {error ? (
        <p
          id={`${id}-note`}
          role="alert"
          className="text-sm font-medium text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}

const hasKeys = () => window.matchMedia('(any-pointer: fine)').matches

const KNOWN = 'has-account'
export const rememberAccount = () => localStorage.setItem(KNOWN, 'yes')
const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' })

type Problem = { field: 'username' | 'password' | 'form'; text: string }

export function SignIn({
  title,
  about,
  onSubmit,
}: {
  title: string
  about: string | null
  onSubmit: () => void
}) {
  const [isNew, setIsNew] = useState(() => localStorage.getItem(KNOWN) === null)
  const [error, setError] = useState<Problem | null>(null)
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth)
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth)
  const passkey = usePasskeySignIn()
  const canEmail = useQuery(api.email.canSend, isNew ? 'skip' : {})
  const [isByEmail, setIsByEmail] = useState(false)
  const pending = signingUp || signingIn || passkey.pending

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    const username = String(form.get('username'))
    const password = String(form.get('password'))
    if (!username)
      return setError({ field: 'username', text: 'Pick a username.' })
    if (!password)
      return setError({ field: 'password', text: 'Pick a password.' })
    setError(null)
    onSubmit()
    const result = await (isNew ? signUp : signIn)({ username, password })
    if (result.status === 'complete') rememberAccount()
    else {
      if (result.userError.error === 'USERNAME_TAKEN') setIsNew(false)
      setError(describe(result.userError))
    }
  }

  async function submitPasskey() {
    if (pending) return
    setError(null)
    onSubmit()
    const problem = await passkey.signIn()
    if (problem) setError({ field: 'form', text: problem })
    else rememberAccount()
  }

  if (isByEmail) return <EmailSignIn onClose={() => setIsByEmail(false)} />
  return (
    <>
      <Card title={title} about={isNew ? about : null}>
        {!hasKeys() && (
          <p className="rounded-xl bg-muted px-3.5 py-2.5 text-sm font-semibold">
            You walk with a keyboard, so open this page on a laptop.
          </p>
        )}
        <form onSubmit={submit} noValidate className="grid gap-4">
          <Field
            label="Username"
            hint={
              isNew
                ? 'Others see it, so use a pseudonym. Self-promotion gets swapped for a silly name.'
                : undefined
            }
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            maxLength={24}
            autoFocus
            error={error?.field === 'username' ? error.text : null}
          />
          <Field
            key={isNew ? 'new' : 'known'}
            label="Password"
            name="password"
            type="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            placeholder={isNew ? '10 characters or more' : undefined}
            error={error?.field === 'password' ? error.text : null}
          />
          {error?.field === 'form' ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error.text}
            </p>
          ) : null}
          <Button
            type="submit"
            className="h-12 text-base"
            aria-label={signingUp || signingIn ? 'One moment' : undefined}
          >
            {signingUp || signingIn ? (
              <Paws className="size-auto h-6" />
            ) : isNew ? (
              'Create account'
            ) : (
              'Sign in'
            )}
          </Button>
          {canUsePasskeys() && (
            <Button
              variant="outline"
              className="h-12 text-base"
              aria-label={passkey.pending ? 'One moment' : undefined}
              onClick={() => void submitPasskey()}
            >
              {passkey.pending ? (
                <Paws className="size-auto h-6" />
              ) : (
                'Sign in with a passkey'
              )}
            </Button>
          )}
          {!isNew && canEmail && (
            <Button
              variant="outline"
              className="h-12 text-base"
              onClick={() => setIsByEmail(true)}
            >
              Sign in with an email link
            </Button>
          )}
        </form>
        <Button
          variant="link"
          className="h-9 justify-self-start px-0"
          onClick={() => {
            setIsNew(!isNew)
            setError(null)
          }}
        >
          {isNew ? 'Sign in instead' : 'Create an account instead'}
        </Button>
      </Card>
      <BuiltWithConvex />
    </>
  )
}

function usePasskeySignIn() {
  const start = useMutation(api.auth.startPasskeySignIn)
  const finish = useMutation(api.auth.finishPasskeySignIn)
  const { setSession } = useAuthActions()
  const [pending, setPending] = useState(false)

  async function signIn(): Promise<string | null> {
    setPending(true)
    try {
      const { options } = await start()
      const response = await pickPasskey(options)
      const result = await finish({ response })
      if (result.status === 'complete') {
        await setSession(result.tokens)
        return null
      }
      if (result.userError.error !== 'UNKNOWN_CREDENTIAL')
        return 'That did not work. Try again.'
      void forgetPasskey(response.id, options.rpId)
      return 'That passkey was removed, or its account was deleted. Use a username and password.'
    } catch (error) {
      if (wasCancelled(error))
        return 'No passkey was used. Try again, or use a username and password.'
      console.error(error)
      return 'That did not work. Try again.'
    } finally {
      setPending(false)
    }
  }
  return { signIn, pending }
}

function BuiltWithConvex() {
  return (
    <a
      href="https://www.convex.dev/"
      target="_blank"
      rel="noopener"
      className="absolute right-0 bottom-0 z-10 flex h-8 items-center rounded-tl-xl bg-card/75 pl-3 text-xs text-card-foreground underline-offset-4 outline-none hover:underline focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
    >
      Built with
      <img
        src={asset('/logos/convex.svg')}
        alt="Convex"
        width={382}
        height={146}
        className="h-8 w-auto"
      />
    </a>
  )
}

function describe(error: UserError): Problem {
  const username = (text: string) => ({ field: 'username' as const, text })
  const password = (text: string) => ({ field: 'password' as const, text })
  if (error.error === 'OTHER_ERROR' && isRateLimitError(error.cause)) {
    const opens = clock.format(Date.now() + error.cause.data.retryAfter)
    return {
      field: 'form',
      text: `Too many new players today. You can move in from ${opens}.`,
    }
  }
  switch (error.error) {
    case 'USERNAME_TAKEN':
      return username('Taken. Is it you? Sign in.')
    case 'USERNAME_TOO_SHORT':
      return username(`${error.minimumLength} characters or more.`)
    case 'USERNAME_TOO_LONG':
      return username(`${error.maximumLength} characters at most.`)
    case 'USERNAME_HAS_SURROUNDING_WHITESPACE':
      return username('No space at the start or end.')
    case 'USERNAME_HAS_INVALID_CHARACTERS':
      return username('Some of those characters are not allowed.')
    case 'PASSWORD_TOO_SHORT':
      return password(`${error.minimumLength} characters or more.`)
    case 'PASSWORD_TOO_LONG':
      return password(`${error.maximumLength} characters at most.`)
    case 'PASSWORD_HAS_SURROUNDING_WHITESPACE':
      return password('No space at the start or end.')
    case 'PASSWORD_TOO_COMMON':
      return password('Too common. Pick another.')
    default:
      return password('That did not match.')
  }
}

export function OneField({
  title,
  label,
  button,
  empty,
  maxLength,
  type,
  autoComplete = 'off',
  pending = false,
  problem,
  onSubmit,
  onClose,
}: {
  title: string
  label: string
  button: string
  empty: string
  maxLength?: number
  type?: 'email'
  autoComplete?: string
  pending?: boolean
  problem: string | null
  onSubmit: (value: string) => void
  onClose: () => void
}) {
  const [missing, setMissing] = useState(false)
  return (
    <Card title={title}>
      <form
        noValidate
        className="grid gap-4"
        onKeyDown={(event) => event.key === 'Escape' && onClose()}
        onSubmit={(event) => {
          event.preventDefault()
          const value = String(
            new FormData(event.currentTarget).get('value'),
          ).trim()
          setMissing(!value)
          if (value) onSubmit(value)
        }}
      >
        <Field
          label={label}
          name="value"
          type={type}
          autoComplete={autoComplete}
          autoFocus
          maxLength={maxLength}
          onChange={() => setMissing(false)}
          error={missing ? empty : problem}
        />
        <Button
          type="submit"
          className="h-12 text-base"
          aria-label={pending ? 'One moment' : undefined}
        >
          {pending ? <Paws className="size-auto h-6" /> : button}
        </Button>
        <Button
          variant="link"
          className="h-9 justify-self-start px-0"
          onClick={onClose}
        >
          Back
        </Button>
      </form>
    </Card>
  )
}
