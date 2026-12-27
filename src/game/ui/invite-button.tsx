import { cn } from 'cn'
import { useId, useState } from 'react'
import { isExpired } from '../../../convex/lib/joinCode'
import { inviteLink, spacedCode, stopsWorking } from '../invite'
import type { House } from '../types'
import { CheckIcon, CrossIcon, InviteIcon, LinkIcon } from './icons'
import { Button } from '~/components/ui/button'

const MAIN_BUTTON =
  'h-11 gap-2 bg-accent px-4 text-base text-accent-foreground shadow-md hover:bg-accent/90'

type Invited = { house: House; now: number; onRenew: () => void }

function useInvite({ house: { joinCode, joinCodeExpiresAt }, now }: Invited) {
  const [last, setLast] = useState({ link: '', is: 'idle' })
  const link = inviteLink(joinCode)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setLast({ link, is: 'copied' })
      setTimeout(() => setLast({ link, is: 'idle' }), 2_000)
    } catch {
      setLast({ link, is: 'refused' })
    }
  }
  return {
    link,
    copy,
    code: spacedCode(joinCode),
    state: last.link === link ? last.is : 'idle',
    until:
      !joinCodeExpiresAt || isExpired(joinCodeExpiresAt, now)
        ? null
        : stopsWorking(joinCodeExpiresAt, now),
  }
}

const LinkField = ({
  link,
  className,
}: {
  link: string
  className: string
}) => (
  <input
    aria-label="Invite link"
    readOnly
    autoFocus
    value={link}
    onFocus={(event) => event.currentTarget.select()}
    className={cn('h-9 rounded-lg px-3 text-sm', className)}
  />
)

export function InviteButton(props: Invited) {
  const { link, copy, code, state, until } = useInvite(props)
  if (!until)
    return (
      <Button
        onClick={props.onRenew}
        className={cn(MAIN_BUTTON, 'max-sm:px-3 max-sm:text-sm')}
      >
        <LinkIcon className="max-sm:hidden" />
        <span className="sm:hidden">New code</span>
        <span className="max-sm:hidden">New invite code</span>
      </Button>
    )

  return (
    <div className="pointer-events-none! grid justify-items-end gap-2.5 *:pointer-events-auto">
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
        <LinkField link={link} className="w-72 bg-card text-card-foreground" />
      ) : (
        <p
          title={until}
          className="max-sm:hidden rounded-lg bg-card px-2.5 py-1 font-mono text-sm tracking-wide text-card-foreground shadow-sm"
        >
          {code}
        </p>
      )}
      <Button
        variant="outline"
        title="The old code stops working"
        onClick={props.onRenew}
      >
        New code
      </Button>
    </div>
  )
}

/** On a phone, one round button where the partner's face will be. */
export function InviteCorner(props: Invited) {
  const [open, setOpen] = useState(false)
  const card = useId()
  const { link, copy, code, state, until } = useInvite(props)
  return (
    <>
      <button
        type="button"
        data-over-map
        aria-label="Invite your partner"
        aria-expanded={open}
        aria-controls={card}
        onClick={() => setOpen(!open)}
        className="press grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-accent"
      >
        <InviteIcon className="size-6.5" />
      </button>
      <section
        id={card}
        hidden={!open}
        data-over-map={open ? '' : undefined}
        aria-label="Invite your partner"
        className="absolute top-26 right-0 z-10 w-67 rounded-2xl bg-card p-3 text-card-foreground shadow-md sideways:top-13"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[0.9375rem] font-black">Invite your partner</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setOpen(false)}
            className="-m-2.5 grid size-11 place-items-center rounded-xl focus-visible:outline-3 focus-visible:-outline-offset-5 focus-visible:outline-ring"
          >
            <CrossIcon />
          </button>
        </div>
        {until &&
          (state === 'refused' ? (
            <LinkField link={link} className="mt-2 w-full bg-muted" />
          ) : (
            <p
              title={until}
              className="mt-2 rounded-lg bg-muted py-1 text-center font-mono text-[0.9375rem] font-semibold"
            >
              {code}
            </p>
          ))}
        <div className="mt-3 flex gap-3">
          {until && (
            <Button
              onClick={() => void copy()}
              className={cn(MAIN_BUTTON, 'flex-1')}
            >
              {state === 'copied' ? <CheckIcon /> : <LinkIcon />}
              {state === 'copied' ? 'Copied' : 'Copy link'}
            </Button>
          )}
          <Button
            variant={until ? 'outline' : 'default'}
            title={until ? 'The old code stops working' : undefined}
            className={cn('h-11', !until && cn(MAIN_BUTTON, 'flex-1'))}
            onClick={props.onRenew}
          >
            New code
          </Button>
        </div>
      </section>
    </>
  )
}
