import { cn } from 'cn'
import { useMutation, usePaginatedQuery } from 'convex/react'
import { useEffect, useId, useRef } from 'react'
import type { RefObject } from 'react'
import { api } from '../../../../convex/_generated/api'
import { PRIVATE } from '../../../../convex/lib/messages'
import { card } from '../../ui/hud'
import { ChevronIcon } from '../../ui/icons'
import { stopWalking } from '../../world/walker'
import { MessageIcon } from '../trouble/icons'
import { Lines } from './lines'
import { Write } from './write'
import { Button } from '~/components/ui/button'
import { formatCount } from '~/lib/format'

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
  const send = useMutation(api.messages.send)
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
          {partnerName && (
            <div className="p-3">
              <Write
                label={`Message to ${partnerName}`}
                maxLength={PRIVATE.maxLength}
                shortcut="T"
                box={box}
                onSend={(message) => send({ message })}
                onFocus={stopWalking}
                onLeave={backToTheGame}
              />
            </div>
          )}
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
  return (
    <div
      ref={log}
      role="log"
      tabIndex={0}
      aria-label="Written so far"
      className="scrolls max-h-[clamp(4rem,calc(100dvh-31rem),15rem)] max-lg:max-h-[clamp(4rem,calc(100dvh-34rem),15rem)] pt-3 pb-1 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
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
      <Lines
        messages={[...results].reverse().map(({ movedOut, ...message }) => ({
          ...message,
          name: movedOut,
        }))}
      />
    </div>
  )
}
