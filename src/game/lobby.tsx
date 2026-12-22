import { useAuthActions } from '@convex-dev/auth/react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { DoorCard } from './door-card'
import { useAction } from './use-action'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

export function Lobby() {
  const create = useMutation(api.households.create)
  const join = useMutation(api.households.join)
  const { signOut } = useAuthActions()
  const { problem, run } = useAction()

  return (
    <DoorCard title="Where do you live?">
      <form
        className="grid gap-1.5"
        onSubmit={(event) => {
          event.preventDefault()
          const petName = String(
            new FormData(event.currentTarget).get('petName'),
          )
          void run(() => create({ petName }))
        }}
      >
        <Label htmlFor="petName">Adopt a cat and name it</Label>
        <div className="flex gap-2">
          <Input
            id="petName"
            name="petName"
            maxLength={20}
            required
            className="h-10"
          />
          <Button type="submit" className="h-10 px-4">
            Adopt
          </Button>
        </div>
      </form>
      <form
        className="grid gap-1.5 border-t pt-6"
        onSubmit={(event) => {
          event.preventDefault()
          const joinCode = String(
            new FormData(event.currentTarget).get('joinCode'),
          )
          void run(() => join({ joinCode }))
        }}
      >
        <Label htmlFor="joinCode">
          Or join your partner with their house code
        </Label>
        <div className="flex gap-2">
          <Input
            id="joinCode"
            name="joinCode"
            maxLength={6}
            required
            autoCapitalize="characters"
            autoComplete="off"
            className="h-10 uppercase"
          />
          <Button type="submit" variant="secondary" className="h-10 px-4">
            Move in
          </Button>
        </div>
      </form>
      {problem && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {problem}
        </p>
      )}
      <Button
        variant="link"
        className="justify-self-start px-0"
        onClick={() => void signOut()}
      >
        Sign out
      </Button>
    </DoorCard>
  )
}
