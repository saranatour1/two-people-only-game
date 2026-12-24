import { useMutation } from 'convex/react'
import { useState } from 'react'
import { api } from '../../../convex/_generated/api'
import { NOBODY } from '../../../convex/lib/account'
import type { House } from '../types'
import { useHome } from '../use-home'
import { Field } from './entry'
import { Paws } from './paws'
import { Button } from '~/components/ui/button'

/** Says what goes and what stays, and asks for the password. */
export function DeleteAccount({
  house,
  partnerName,
}: {
  house: House | null
  partnerName: string | null
}) {
  const remove = useMutation(api.account.remove)
  const family = useHome('family', house ? { householdId: house._id } : 'skip')
  const [problem, setProblem] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  async function submit(password: string) {
    if (isPending) return
    if (!password) return setProblem('Type your password first.')
    setProblem(null)
    setIsPending(true)
    try {
      const result = await remove({ password })
      // The game sees that nobody is signed in any more, and shows the first card.
      if (result.status === 'deleted') return localStorage.clear()
      setProblem(
        result.status === 'wrong'
          ? 'That is not your password.'
          : `Too many tries. Wait ${Math.ceil(result.forMs / 1_000)} seconds.`,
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
        void submit(String(new FormData(event.currentTarget).get('password')))
      }}
    >
      <div className="grid gap-2 text-sm">
        <p>Your username, your password and your looks are gone for good.</p>
        {house && !partnerName && (
          <p>
            So are the flat, the money and the diary. There is a new home for{' '}
            {house.petName}.
          </p>
        )}
        {house && partnerName && (
          <p>
            {partnerName} keeps the flat, {house.petName}, the money and the
            diary, where you are called “{NOBODY}” from then on.
            {family?.married && ' It also ends your marriage.'}
          </p>
        )}
      </div>
      <Field
        label="Your password"
        name="password"
        type="password"
        autoComplete="current-password"
        autoFocus
        onChange={() => setProblem(null)}
        error={problem}
      />
      <Button
        type="submit"
        variant="destructive"
        className="h-11"
        aria-label={isPending ? 'One moment' : undefined}
      >
        {isPending ? <Paws className="size-auto h-6" /> : 'Delete for good'}
      </Button>
    </form>
  )
}
