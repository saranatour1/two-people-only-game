import { useMutation, useQuery } from 'convex/react'
import { useEffect, useRef } from 'react'
import { api } from '../../../../convex/_generated/api'
import { TOWN } from '../../../../convex/lib/messages'
import { Fetching } from '../../ui/paws'
import { Sheet } from '../../ui/sheet'
import { Lines } from './lines'
import { Write } from './write'

export default function TownChat({ onClose }: { onClose: () => void }) {
  const messages = useQuery(api.messages.town)
  const send = useMutation(api.messages.sendToTown)
  const end = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLInputElement>(null)
  useEffect(() => {
    box.current?.focus()
  }, [])
  const newest = messages?.at(-1)?._id
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [newest])
  return (
    <Sheet
      title="Town chat"
      className="h-[min(46rem,calc(100dvh-2rem))] w-[min(40rem,calc(100vw-2rem))] *:h-full [&_.scrolls]:flex-1"
      onClose={onClose}
    >
      <div className="grid min-h-full grid-rows-[1fr_auto]">
        {!messages ? (
          <Fetching className="py-12" />
        ) : messages.length === 0 ? (
          <p className="self-center text-center">
            Everybody who plays can read this. Say hello.
          </p>
        ) : (
          <div role="log" aria-label="Written so far" className="self-end">
            <Lines messages={messages} />
          </div>
        )}
        <div className="sticky -bottom-5 -mx-5 -mb-5 bg-card px-5 pt-3 pb-5">
          <Write
            label="Message to everybody who plays"
            maxLength={TOWN.maxLength}
            box={box}
            onSend={(message) => send({ message })}
          />
        </div>
        <div ref={end} />
      </div>
    </Sheet>
  )
}
