import { useAuthActions } from '@convex-dev/auth/react'
import { useMutation, useQuery } from 'convex/react'
import { useState } from 'react'
import { api } from '../../../convex/_generated/api'
import type { House } from '../types'
import type { Run } from '../use-action'
import { Sheet } from './sheet'
import { Button } from '~/components/ui/button'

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
  const family = useQuery(api.family.current, { householdId: house._id })
  const [sure, setSure] = useState(false)
  const alone = house.players.length === 1
  const staying = [house.petName, family?.child?.name].filter(Boolean)
  return (
    <Sheet
      title={sure ? 'Move out?' : 'Leaving?'}
      className="w-[min(340px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {sure && (
        <p className="mb-4 text-sm">
          {alone
            ? `The flat is gone, and there is a new home for ${staying.join(' and ')}.`
            : `${staying.join(', ')} and the money stay. You need a new invite to come back.`}
          {!alone && family?.married && ' It also ends your marriage.'}
        </p>
      )}
      <div className="grid gap-2">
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
