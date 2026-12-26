import { useState } from 'react'
import { isExpired } from '../../../convex/lib/joinCode'
import { inviteLink, spacedCode, stopsWorking } from '../invite'
import type { House } from '../types'
import { CheckIcon, LinkIcon } from './icons'
import { Button } from '~/components/ui/button'

const MAIN_BUTTON =
  'h-11 gap-2 bg-accent px-4 text-base text-accent-foreground shadow-md hover:bg-accent/90'

export function InviteButton({
  house: { joinCode, joinCodeExpiresAt },
  now,
  onRenew,
}: {
  house: House
  now: number
  onRenew: () => void
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'refused'>('idle')
  const link = inviteLink(joinCode)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setState('copied')
      setTimeout(() => setState('idle'), 2_000)
    } catch {
      setState('refused')
    }
  }

  if (!joinCodeExpiresAt || isExpired(joinCodeExpiresAt, now))
    return (
      <Button onClick={onRenew} className={MAIN_BUTTON}>
        <LinkIcon />
        New invite code
      </Button>
    )

  return (
    <div className="grid justify-items-end gap-2.5">
      <Button onClick={() => void copy()} className={MAIN_BUTTON}>
        {state === 'copied' ? <CheckIcon /> : <LinkIcon />}
        {state === 'copied' ? (
          'Copied'
        ) : (
          <>
            <span className="sm:hidden">Invite</span>
            <span className="max-sm:hidden">Copy invite link</span>
          </>
        )}
      </Button>
      {state === 'refused' ? (
        <input
          aria-label="Invite link"
          readOnly
          autoFocus
          value={link}
          onFocus={(event) => event.currentTarget.select()}
          className="h-9 w-72 rounded-lg bg-card px-3 text-sm text-card-foreground"
        />
      ) : (
        <p
          title={stopsWorking(joinCodeExpiresAt, now)}
          className="max-sm:hidden rounded-lg bg-card px-2.5 py-1 font-mono text-sm tracking-wide text-card-foreground shadow-sm"
        >
          {spacedCode(joinCode)}
        </p>
      )}
      <Button
        variant="outline"
        title="The old code stops working"
        onClick={onRenew}
      >
        New code
      </Button>
    </div>
  )
}
