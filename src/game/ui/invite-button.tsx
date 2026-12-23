import { useState } from 'react'
import { inviteLink, spacedCode } from '../invite'
import { CheckIcon, LinkIcon } from './icons'
import { Button } from '~/components/ui/button'

/** Stays on screen until the second person has moved in. */
export function InviteButton({ joinCode }: { joinCode: string }) {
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

  return (
    <div className="grid justify-items-end gap-1.5">
      <Button
        onClick={() => void copy()}
        className="h-11 gap-2 bg-accent px-4 text-base text-accent-foreground shadow-md hover:bg-accent/90"
      >
        {state === 'copied' ? <CheckIcon /> : <LinkIcon />}
        {state === 'copied' ? (
          'Copied'
        ) : (
          <>
            {/* Beside the pet there is no room for more on a phone. */}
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
        <p className="max-sm:hidden rounded-lg bg-card px-2.5 py-1 font-mono text-sm tracking-wide text-card-foreground shadow-sm">
          {spacedCode(joinCode)}
        </p>
      )}
    </div>
  )
}
