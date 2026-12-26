import { useAuthActions } from '@convex-dev/auth/react'
import { useMutation } from 'convex/react'
import { useState } from 'react'
import { api } from '../../../convex/_generated/api'
import type { House, Me } from '../types'
import type { Run } from '../use-action'
import { canUsePasskeys } from '../passkeys'
import { DeleteAccount } from './delete-account'
import { Sheet } from './sheet'
import { Button } from '~/components/ui/button'
import { useHome } from '../use-home'
import { sayGoodbye } from '../use-here'

const TITLES = {
  choose: 'Leave',
  'move-out': 'Move out?',
  delete: 'Delete your account?',
}

export function Leave({
  me,
  house,
  run,
  onPasskeys,
  onClose,
}: {
  me: Me
  house: House | null
  run: Run
  onPasskeys: () => void
  onClose: () => void
}) {
  const leave = useMutation(api.households.leave)
  const { signOut } = useAuthActions()
  const family = useHome('family', house ? { householdId: house._id } : 'skip')
  const [step, setStep] = useState<keyof typeof TITLES>('choose')
  const partner = house?.players.find(({ _id }) => _id !== me._id)
  return (
    <Sheet
      title={TITLES[step]}
      className="w-[min(340px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {step === 'choose' && (
        <div className="grid gap-3">
          <Button
            className="h-11"
            onClick={() => void sayGoodbye().then(signOut)}
          >
            Sign out
          </Button>
          {canUsePasskeys() && (
            <Button variant="outline" className="h-11" onClick={onPasskeys}>
              Passkeys
            </Button>
          )}
          {house && (
            <Button
              variant="outline"
              className="h-11"
              onClick={() => setStep('move-out')}
            >
              Move out
            </Button>
          )}
          <Button
            variant="outline"
            className="h-11"
            onClick={() => setStep('delete')}
          >
            Delete account
          </Button>
        </div>
      )}
      {step === 'move-out' && house && (
        <>
          <p className="mb-4 text-sm">
            {partner
              ? `${house.petName} and the money stay. You need a new invite to come back.`
              : `The flat is gone, and there is a new home for ${house.petName}.`}
            {partner && family?.married && ' It also ends your marriage.'}
          </p>
          <Button
            variant="destructive"
            className="h-11 w-full"
            onClick={() => {
              onClose()
              void run(() => leave())
            }}
          >
            Move out
          </Button>
        </>
      )}
      {step === 'delete' && (
        <DeleteAccount house={house} partnerName={partner?.name ?? null} />
      )}
    </Sheet>
  )
}
