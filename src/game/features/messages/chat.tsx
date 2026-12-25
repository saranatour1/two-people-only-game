import { cn } from 'cn'
import { useMutation, usePaginatedQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import { api } from '../../../../convex/_generated/api'
import { MAX_MESSAGE_LENGTH } from '../../../../convex/lib/messages'
import { card } from '../../ui/hud'
import { ChevronIcon } from '../../ui/icons'
import { Key } from '../../ui/key'
import { useAction } from '../../use-action'
import { stopWalking } from '../../world/walker'
import { MessageIcon } from '../trouble/icons'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { formatCount, formatDay, formatStamp } from '~/lib/format'

type Message = FunctionReturnType<typeof api.messages.list>['page'][number]
const PAGE = 20

const backToTheGame = (from: Element) => from.closest('main')?.focus()

export function Chat({
  partnerName,
  isOpen,
  unread,
  box,
  onToggle,
  onShown,
  onRead,
}: {
  partnerName: string | null
  isOpen: boolean
  unread: number
  box: RefObject<HTMLInputElement | null>
  onToggle: () => void
  onShown: (isShown: boolean) => void
  onRead: (at: number) => void
}) {
  const content = useId()
  return (
    <section
      data-over-map
      aria-label="Messages"
      className={cn(
        card,
        'pointer-events-auto w-72 max-w-[calc(100vw-2rem)] overflow-hidden',
        !isOpen && 'w-max max-w-72',
      )}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={content}
        title={isOpen ? 'Hide messages' : 'Show messages'}
        onClick={(event) => {
          onToggle()
          backToTheGame(event.currentTarget)
        }}
        className="flex h-10 w-full items-center gap-2.5 bg-primary px-3.5 text-left text-primary-foreground focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent"
      >
        <MessageIcon className="size-5 shrink-0" />
        <span className="mr-auto truncate font-bold">
          {partnerName ?? 'Messages'}
        </span>
        {unread > 0 && (
          <span
            aria-label={`${formatCount(unread)} new`}
            className="grid h-5.5 min-w-5.5 place-items-center rounded-full bg-destructive px-1 text-xs font-bold text-white tabular-nums"
          >
            {formatCount(unread)}
          </span>
        )}
        <ChevronIcon
          className={cn('size-5 shrink-0', !isOpen && 'rotate-180')}
        />
      </button>
      {isOpen && (
        <div id={content}>
          <Log isAlone={!partnerName} onShown={onShown} onRead={onRead} />
          {partnerName && <Write partnerName={partnerName} box={box} />}
        </div>
      )}
    </section>
  )
}

function Log({
  isAlone,
  onShown,
  onRead,
}: {
  isAlone: boolean
  onShown: (isShown: boolean) => void
  onRead: (at: number) => void
}) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.messages.list,
    {},
    { initialNumItems: PAGE },
  )
  const log = useRef<HTMLDivElement>(null)
  const newest = results.at(0)?._creationTime
  useEffect(() => {
    onShown(true)
    return () => onShown(false)
  }, [onShown])
  useEffect(() => {
    if (newest === undefined) return
    log.current?.scrollTo({ top: log.current.scrollHeight })
    const read = () => {
      if (!document.hidden) onRead(newest)
    }
    read()
    document.addEventListener('visibilitychange', read)
    return () => document.removeEventListener('visibilitychange', read)
  }, [newest, onRead])
  if (results.length === 0)
    return isAlone && status === 'Exhausted' ? (
      <p className="p-4 text-sm">
        You can write here once somebody lives with you.
      </p>
    ) : null
  const messages = [...results].reverse()
  const today = formatDay(Date.now())
  return (
    <div
      ref={log}
      role="log"
      tabIndex={0}
      aria-label="Written so far"
      className="scrolls max-h-[clamp(4rem,calc(100dvh-27.5rem),15rem)] max-lg:max-h-[clamp(4rem,calc(100dvh-34rem),15rem)] pt-3 pb-1 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
    >
      {status === 'CanLoadMore' && (
        <Button
          variant="outline"
          className="mb-3 w-full"
          onClick={() => loadMore(PAGE)}
        >
          Show older messages
        </Button>
      )}
      <ol className="grid gap-1.5 text-sm">
        {messages.map((message, index) => {
          const day = formatDay(message._creationTime)
          const before = messages.at(index - 1)
          const isNewDay =
            index === 0 || day !== formatDay(before!._creationTime)
          return (
            <Bubble
              key={message._id}
              {...message}
              day={isNewDay && (index > 0 || day !== today) ? day : null}
            />
          )
        })}
      </ol>
    </div>
  )
}

function Bubble({
  message,
  isMine,
  movedOut,
  day,
  _creationTime,
}: Message & { day: string | null }) {
  return (
    <li className="grid">
      {day && <span className="my-1.5 text-center font-bold">{day}</span>}
      <p
        title={formatStamp(_creationTime)}
        className={cn(
          'w-fit max-w-[88%] rounded-2xl px-3 py-1.5 wrap-anywhere whitespace-pre-line',
          isMine
            ? 'justify-self-end bg-primary text-primary-foreground'
            : 'bg-secondary text-secondary-foreground',
        )}
      >
        {movedOut ? (
          <span className="block font-bold">{movedOut}</span>
        ) : (
          <span className="sr-only">{isMine ? 'You: ' : 'They: '}</span>
        )}
        {message}
      </p>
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
    if (!message.trim()) return
    if (await run(() => send({ message })))
      setMessage((now) => (now === message ? '' : now))
  }
  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation()
    if (event.nativeEvent.isComposing || event.key !== 'Escape') return
    event.preventDefault()
    backToTheGame(event.currentTarget)
  }
  return (
    <form
      className="grid gap-1.5 p-3"
      onSubmit={(event) => {
        event.preventDefault()
        backToTheGame(event.currentTarget)
        void submit()
      }}
    >
      <p role="status" className="text-sm font-medium empty:sr-only">
        {problem}
      </p>
      <div className="relative">
        <Input
          ref={box}
          aria-label={`Message to ${partnerName}`}
          aria-keyshortcuts="T"
          placeholder="Message"
          maxLength={MAX_MESSAGE_LENGTH}
          autoComplete="off"
          enterKeyHint="send"
          className="peer h-10 pr-12 focus:pr-2.5"
          value={message}
          onFocus={stopWalking}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={press}
        />
        <Key className="pointer-events-none absolute top-1.75 right-2 peer-focus:hidden">
          T
        </Key>
      </div>
    </form>
  )
}
