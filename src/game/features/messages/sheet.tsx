import { cn } from 'cn'
import { useMutation, usePaginatedQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { api } from '../../../../convex/_generated/api'
import { MAX_MESSAGE_LENGTH } from '../../../../convex/lib/messages'
import { Fetching } from '../../ui/paws'
import { PHONE, Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { formatDay, formatStamp } from '~/lib/format'

type Message = FunctionReturnType<typeof api.messages.list>['page'][number]
const PAGE = 30

function byDay(messages: ReadonlyArray<Message>) {
  const days = new Map<string, Array<Message>>()
  for (const message of [...messages].reverse()) {
    const day = formatDay(message._creationTime)
    days.set(day, [...(days.get(day) ?? []), message])
  }
  return [...days]
}

export default function MessageSheet({
  partnerName,
  onRead,
  onClose,
}: {
  partnerName: string | null
  onRead: (at: number) => void
  onClose: () => void
}) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.messages.list,
    {},
    { initialNumItems: PAGE },
  )
  const end = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLInputElement>(null)
  useEffect(() => box.current?.focus(), [])
  const newest = results.at(0)?._creationTime
  useEffect(() => {
    if (newest === undefined) return
    end.current?.scrollIntoView({ block: 'end' })
    onRead(newest)
  }, [newest, onRead])
  return (
    <Sheet
      title={partnerName ?? 'Messages'}
      className={PHONE}
      onClose={onClose}
    >
      {status === 'LoadingFirstPage' && <Fetching className="py-12" />}
      {status === 'Exhausted' && results.length === 0 && (
        <p className="py-12 text-center text-muted-foreground">
          {partnerName
            ? `Only you and ${partnerName} can read what you write here.`
            : 'You can write here once somebody lives with you.'}
        </p>
      )}
      {status === 'CanLoadMore' && (
        <Button
          variant="outline"
          className="mb-4 w-full"
          onClick={() => loadMore(PAGE)}
        >
          Show older messages
        </Button>
      )}
      <div className="grid gap-5">
        {byDay(results).map(([day, messages]) => (
          <section key={day}>
            <h3 className="mb-2 text-center text-sm font-bold">{day}</h3>
            <ol className="grid gap-2">
              {messages.map((message) => (
                <Bubble key={message._id} {...message} />
              ))}
            </ol>
          </section>
        ))}
      </div>
      {partnerName && <Write partnerName={partnerName} box={box} />}
      <div ref={end} />
    </Sheet>
  )
}

function Bubble({ message, isMine, movedOut, _creationTime }: Message) {
  return (
    <li
      title={formatStamp(_creationTime)}
      className={cn(
        'w-fit max-w-[85%] rounded-2xl px-3.5 py-2 wrap-anywhere whitespace-pre-line',
        isMine
          ? 'justify-self-end bg-primary text-primary-foreground'
          : 'bg-secondary text-secondary-foreground',
      )}
    >
      {movedOut ? (
        <span className="block text-sm font-bold">{movedOut}</span>
      ) : (
        <span className="sr-only">{isMine ? 'You: ' : 'They: '}</span>
      )}
      {message}
    </li>
  )
}

function Write({
  partnerName,
  box,
}: {
  partnerName: string
  box: RefObject<HTMLInputElement | null>
}) {
  const send = useMutation(api.messages.send)
  const { problem, run } = useAction()
  const [message, setMessage] = useState('')
  const submit = async () => {
    if (message.trim() && (await run(() => send({ message })))) setMessage('')
    box.current?.focus()
  }
  return (
    <form
      className="sticky -bottom-5 -mx-5 mt-4 -mb-5 grid gap-1.5 bg-card px-5 pt-2 pb-5"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <p role="status" className="text-sm font-medium empty:sr-only">
        {problem}
      </p>
      <div className="flex gap-3">
        <Input
          ref={box}
          aria-label={`Message to ${partnerName}`}
          placeholder="Message"
          maxLength={MAX_MESSAGE_LENGTH}
          autoComplete="off"
          className="h-10"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <Button type="submit" className="h-10 px-4">
          Send
        </Button>
      </div>
    </form>
  )
}
