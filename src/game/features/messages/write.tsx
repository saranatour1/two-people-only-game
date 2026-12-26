import { useMutation } from 'convex/react'
import { useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import { api } from '../../../../convex/_generated/api'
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
  if (room === 'town')
    return (
      <Field
        key="town"
        {...place}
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
      key={partner.id}
      {...place}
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
  onSend,
  onFocus,
  onLeave,
}: Place & {
  to: string
  draftKey: string
  drafts: Talk['drafts']
  maxLength: number
  onSend: (message: string) => Promise<unknown>
}) {
  const { problem, run } = useAction()
  const [message, setMessage] = useState(
    () => drafts.current.get(draftKey) ?? '',
  )
  const change = (text: string) => {
    drafts.current.set(draftKey, text)
    setMessage(text)
  }
  const submit = async () => {
    if (!message.trim()) return
    const isSent = await run(() => onSend(message))
    if (isSent && drafts.current.get(draftKey) === message) change('')
  }
  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation()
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
        onLeave?.(event.currentTarget)
        void submit()
      }}
    >
      <p role="status" className="text-sm font-medium empty:sr-only">
        {problem}
      </p>
      <div className="relative">
        <Input
          ref={box}
          aria-label={`Message to ${to}`}
          aria-keyshortcuts={shortcut}
          placeholder={`Write to ${to}`}
          maxLength={maxLength}
          autoComplete="off"
          enterKeyHint="send"
          className="peer h-10 pr-12 focus:pr-2.5"
          value={message}
          onFocus={onFocus}
          onChange={(event) => change(event.target.value)}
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
