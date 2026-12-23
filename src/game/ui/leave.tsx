import { useAuthActions } from '@convex-dev/auth/react'
import { useMutation } from 'convex/react'
import { useState } from 'react'
import { api } from '../../../convex/_generated/api'
import type { House } from '../types'
import type { Run } from '../use-action'
import { Sheet } from './sheet'
import { Button } from '~/components/ui/button'
import { useHome } from '../use-home'

export function Leave({
  house,
  run,
  onClose,
}: {
  house: House
  run: Run
  onClose: () => void
}) {
  const leave = useMutation(api.households.leave)
  const { signOut } = useAuthActions()
  const family = useHome('family', { householdId: house._id })
  const [sure, setSure] = useState(false)
  const alone = house.players.length === 1
  return (
    <Sheet
      title={sure ? 'Move out?' : 'Leaving?'}
      className="w-[min(340px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {sure && (
        <p className="mb-4 text-sm">
          {alone
            ? `The flat is gone, and there is a new home for ${house.petName}.`
            : `${house.petName} and the money stay. You need a new invite to come back.`}
          {!alone && family?.married && ' It also ends your marriage.'}
        </p>
      )}
      <div className="grid gap-3">
        {sure ? (
          <Button
            variant="destructive"
            className="h-11"
            onClick={() => {
              onClose()
              void run(() => leave())
            }}
          >
            Move out
          </Button>
        ) : (
          <>
            <Button className="h-11" onClick={() => void signOut()}>
              Sign out
            </Button>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => setSure(true)}
            >
              Move out
            </Button>
          </>
        )}
      </div>
    </Sheet>
  )
}
