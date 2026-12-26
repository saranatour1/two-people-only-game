import { useMutation } from 'convex/react'
import { useSyncExternalStore } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import { api } from '~/lib/api'
import { PRIVATE, TOWN } from '../../../../convex/lib/messages'
import { Key } from '../../ui/key'
import { useAction } from '../../use-action'
import type { Talk } from './rooms'
import { didSend } from './sent'
import { Input } from '~/components/ui/input'

type Place = {
  shortcut?: string
  box: RefObject<HTMLInputElement | null>
  onFocus?: () => void
  onLeave?: (from: Element) => void
}

export function Write({ talk, ...place }: Place & { talk: Talk }) {
  const { room, partner, drafts } = talk
  const send = useMutation(api.messages.send)
  const sendToTown = useMutation(api.messages.sendToTown)
  const atHome = useAction()
  const inTown = useAction()
  // Neither field has a key, so the cursor stays when the chat changes.
  if (room === 'town')
    return (
      <Field
        {...place}
        {...inTown}
        to="everybody"
        draftKey="town"
        drafts={drafts}
        maxLength={TOWN.maxLength}
        onSend={(message) => sendToTown({ message })}
      />
    )
  if (!partner) return null
  return (
    <Field
      {...place}
      {...atHome}
      to={partner.name}
      draftKey={partner.id}
      drafts={drafts}
      maxLength={PRIVATE.maxLength}
      onSend={async (message) => {
        await send({ message })
        didSend(message)
      }}
    />
  )
}

function Field({
  to,
  draftKey,
  drafts,
  maxLength,
  shortcut,
  box,
  problem,
  run,
  onSend,
  onFocus,
  onLeave,
}: Place &
  ReturnType<typeof useAction> & {
    to: string
    draftKey: string
    drafts: Talk['drafts']
    maxLength: number
    onSend: (message: string) => Promise<unknown>
  }) {
  const current = () => drafts.get(draftKey)
  const message = useSyncExternalStore(drafts.subscribe, current, current)
  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation()
    if (event.key === 'Enter' && event.repeat) event.preventDefault()
    if (!onLeave || event.nativeEvent.isComposing || event.key !== 'Escape')
      return
    event.preventDefault()
    onLeave(event.currentTarget)
  }
  return (
    <form
      className="grid gap-1.5"
      onSubmit={(event) => {
        event.preventDefault()
        if (message.trim())
          void drafts.send(draftKey, (text) => run(() => onSend(text)))
        else onLeave?.(event.currentTarget)
      }}
    >
      <p role="status" className="text-sm font-medium empty:sr-only">
        {problem}
      </p>
      <div className="relative">
        <Input
          ref={box}
          aria-label={`Message to ${to}`}
          aria-keyshortcuts={shortcut && `${shortcut} T`}
          placeholder={`Write to ${to}`}
          maxLength={maxLength}
          autoComplete="off"
          enterKeyHint="send"
          className="peer h-10 pr-18 focus:pr-2.5"
          value={message}
          onFocus={onFocus}
          onChange={(event) => drafts.set(draftKey, event.target.value)}
          onKeyDown={press}
        />
        {shortcut && (
          <Key className="pointer-events-none absolute top-1.75 right-2 peer-focus:hidden">
            {shortcut}
          </Key>
        )}
      </div>
    </form>
  )
}
