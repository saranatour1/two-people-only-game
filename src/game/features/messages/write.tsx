import { useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import { Key } from '../../ui/key'
import { useAction } from '../../use-action'
import { Input } from '~/components/ui/input'

export function Write({
  label,
  maxLength,
  shortcut,
  box,
  onSend,
  onFocus,
  onLeave,
}: {
  label: string
  maxLength: number
  shortcut?: string
  box: RefObject<HTMLInputElement | null>
  onSend: (message: string) => Promise<unknown>
  onFocus?: () => void
  onLeave?: (from: Element) => void
}) {
  const { problem, run } = useAction()
  const [message, setMessage] = useState('')
  const submit = async () => {
    if (!message.trim()) return
    if (await run(() => onSend(message)))
      setMessage((now) => (now === message ? '' : now))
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
          aria-label={label}
          aria-keyshortcuts={shortcut}
          placeholder="Message"
          maxLength={maxLength}
          autoComplete="off"
          enterKeyHint="send"
          className="peer h-10 pr-12 focus:pr-2.5"
          value={message}
          onFocus={onFocus}
          onChange={(event) => setMessage(event.target.value)}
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
