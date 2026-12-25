import { usePaginatedQuery, useQuery } from 'convex/react'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../../../convex/_generated/api'
import { Fetching } from '../../ui/paws'
import { Lines } from './lines'
import type { Room, Talk } from './rooms'
import { Button } from '~/components/ui/button'

const PAGE = 20

export const Written = ({ talk }: { talk: Talk }) =>
  talk.room === 'home' ? <Home talk={talk} /> : <Town talk={talk} />

function Home({ talk }: { talk: Talk }) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.messages.list,
    {},
    { initialNumItems: PAGE },
  )
  return (
    <Log room="home" talk={talk} newest={results.at(0)?._creationTime}>
      {status === 'CanLoadMore' && (
        <Button
          variant="outline"
          className="mb-3 w-full"
          onClick={() => loadMore(PAGE)}
        >
          Show older messages
        </Button>
      )}
      {results.length > 0 ? (
        <Lines
          messages={[...results].reverse().map(({ movedOut, ...message }) => ({
            ...message,
            name: movedOut,
          }))}
        />
      ) : status === 'LoadingFirstPage' ? (
        <Fetching className="py-3" />
      ) : (
        <p className="text-sm">
          {talk.partner
            ? `Only you and ${talk.partner.name} can read this.`
            : 'You can write here once somebody lives with you.'}
        </p>
      )}
    </Log>
  )
}

function Town({ talk }: { talk: Talk }) {
  const messages = useQuery(api.messages.town)
  return (
    <Log
      room="town"
      talk={talk}
      newest={messages && (messages.at(-1)?._creationTime ?? 0)}
    >
      {!messages ? (
        <Fetching className="py-3" />
      ) : messages.length === 0 ? (
        <p className="text-sm">Everybody who plays can read this. Say hello.</p>
      ) : (
        <Lines messages={messages} />
      )}
    </Log>
  )
}

function Log({
  room,
  talk: { onShown, onRead },
  newest,
  children,
}: {
  room: Room
  talk: Talk
  newest: number | undefined
  children: ReactNode
}) {
  const log = useRef<HTMLDivElement>(null)
  const markRead = onRead[room]
  useEffect(() => {
    onShown(room)
    return () => onShown(null)
  }, [room, onShown])
  useEffect(() => {
    if (newest === undefined) return
    const scroller = log.current?.closest('.scrolls')
    scroller?.scrollTo({ top: scroller.scrollHeight })
    const read = () => {
      if (!document.hidden) markRead(newest)
    }
    read()
    document.addEventListener('visibilitychange', read)
    return () => document.removeEventListener('visibilitychange', read)
  }, [newest, markRead])
  return (
    <div ref={log} role="log" aria-label="Written so far" className="self-end">
      {children}
    </div>
  )
}
