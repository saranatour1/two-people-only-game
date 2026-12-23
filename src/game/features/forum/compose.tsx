import { useMutation } from 'convex/react'
import { useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { FORUM_NAME_LENGTH } from '../../../../convex/lib/forum'
import type { Run } from '../../use-action'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'

const area =
  'block field-sizing-content max-h-48 min-h-16 w-full resize-none rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/80'

/** What was typed and not sent, for as long as the game is open. */
export type Drafts = Map<string, string>

/** Writing something. The first time, you also pick the name it goes under. */
export function Compose({
  label,
  placeholder,
  button,
  maxLength,
  ideas,
  drafts,
  draft,
  name,
  run,
  onSend,
}: {
  label: string
  placeholder: string
  button: string
  maxLength: number
  /** Texts to start from, for whoever cannot think of any. */
  ideas?: ReadonlyArray<string>
  drafts: Drafts
  /** Where this one is kept. */
  draft: string
  name: string | null
  run: Run
  onSend: (text: string) => Promise<unknown>
}) {
  const setName = useMutation(api.forum.setName)
  const box = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState(drafts.get(draft) ?? '')
  const write = (next: string) => {
    drafts.set(draft, next)
    setText(next)
  }
  const [newName, setNewName] = useState('')
  const left = maxLength - text.length
  const send = async () => {
    const sent =
      text.trim() !== '' &&
      (await run(async () => {
        if (!name) await setName({ name: newName })
        await onSend(text)
      }))
    if (sent) write('')
    if (sent || !text.trim()) box.current?.focus()
  }
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      <textarea
        aria-label={label}
        placeholder={placeholder}
        ref={box}
        maxLength={maxLength}
        value={text}
        onChange={(event) => write(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.shiftKey) return
          // Enter also picks a word in some languages.
          if (event.nativeEvent.isComposing) return
          event.preventDefault()
          event.currentTarget.form?.requestSubmit()
        }}
        className={area}
      />
      <div className="flex items-center justify-end gap-2">
        {!name && text && (
          <Input
            aria-label="Your name here"
            placeholder="A name nobody knows is yours"
            maxLength={FORUM_NAME_LENGTH.max}
            autoComplete="off"
            className="mr-auto h-9 max-w-72"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
          />
        )}
        {left <= 50 && (
          <span className="text-sm text-muted-foreground tabular-nums">
            {left}
          </span>
        )}
        {ideas && (
          <Button
            variant="ghost"
            size="lg"
            onClick={() => {
              const others = ideas.filter((idea) => idea !== text)
              write(others[Math.floor(Math.random() * others.length)])
            }}
          >
            Find me something
          </Button>
        )}
        <Button type="submit" size="lg">
          {button}
        </Button>
      </div>
    </form>
  )
}

export function NameForm({
  name,
  run,
  onDone,
}: {
  name: string
  run: Run
  onDone: () => void
}) {
  const setName = useMutation(api.forum.setName)
  const [text, setText] = useState(name)
  return (
    <form
      className="mb-4 flex gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void run(() => setName({ name: text })).then((done) => done && onDone())
      }}
    >
      <Input
        aria-label="Your name for new posts"
        maxLength={FORUM_NAME_LENGTH.max}
        autoComplete="off"
        autoFocus
        className="h-9"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button type="submit" size="lg">
        Save
      </Button>
    </form>
  )
}
