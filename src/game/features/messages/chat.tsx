import { cn } from 'cn'
import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import { card } from '../../ui/hud'
import { ChevronIcon } from '../../ui/icons'
import { stopWalking } from '../../world/walker'
import { MessageIcon } from '../trouble/icons'
import { EnlargeIcon } from './icons'
import type { Talk } from './rooms'
import { Tabs } from './tabs'
import { Write } from './write'
import { Written } from './written'
import { formatCount } from '~/lib/format'

const LINGERS_MS = 6_000

const backToTheGame = (from: Element) => from.closest('main')?.focus()

const tool =
  'grid size-9 shrink-0 place-items-center rounded-xl hover:bg-white/15 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent'

export function Chat({
  talk,
  isOpen,
  readAt,
  box,
  onOpen,
  onHide,
  onEnlarge,
}: {
  talk: Talk
  isOpen: boolean
  readAt: number
  box: RefObject<HTMLInputElement | null>
  onOpen: () => void
  onHide: () => void
  onEnlarge: () => void
}) {
  const [isFocused, setIsFocused] = useState(false)
  const [isPointedAt, setIsPointedAt] = useState(false)
  const isInUse = isFocused || isPointedAt
  useEffect(() => {
    if (!isOpen || isInUse) return
    const timer = setTimeout(onHide, LINGERS_MS)
    return () => clearTimeout(timer)
  }, [isOpen, isInUse, talk.room, readAt, onHide])
  useEffect(() => {
    if (isOpen) return
    setIsFocused(false)
    setIsPointedAt(false)
  }, [isOpen])
  if (!isOpen) return <Opener talk={talk} onOpen={onOpen} />
  const hide = (from: Element) => {
    backToTheGame(from)
    onHide()
  }
  return (
    <section
      data-over-map
      aria-label="Messages"
      onFocus={() => setIsFocused(true)}
      onBlur={(event) =>
        setIsFocused(event.currentTarget.contains(event.relatedTarget))
      }
      onPointerMove={({ pointerType }) =>
        setIsPointedAt(pointerType === 'mouse')
      }
      onPointerLeave={() => setIsPointedAt(false)}
      onKeyDownCapture={(event) => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
        event.preventDefault()
        event.stopPropagation()
        hide(event.currentTarget)
      }}
      className={cn(
        card,
        'pointer-events-auto w-80 max-w-[calc(100vw-2rem)] touch:w-full touch:max-w-md animate-in overflow-hidden duration-150 fade-in motion-reduce:animate-none sideways:flex sideways:h-full sideways:flex-col sideways:overscroll-contain',
      )}
    >
      <div className="flex h-11 shrink-0 items-center bg-primary px-1 text-primary-foreground sideways:[@media(max-height:11rem)]:hidden">
        <Tabs talk={talk} shortcut="R" className="mr-auto" />
        <button
          type="button"
          aria-label="Open large"
          title="Open large"
          onClick={onEnlarge}
          className={tool}
        >
          <EnlargeIcon />
        </button>
        <button
          type="button"
          aria-label="Hide messages"
          title="Hide messages"
          onClick={(event) => hide(event.currentTarget)}
          className={tool}
        >
          <ChevronIcon />
        </button>
      </div>
      <div
        key={talk.room}
        tabIndex={0}
        className="scrolls max-h-[clamp(4rem,calc(100dvh-27.5rem),15rem)] max-lg:max-h-[clamp(4rem,calc(100dvh-30.5rem),15rem)] max-md:max-h-[clamp(4rem,calc(100dvh-33rem),15rem)] touch:max-h-[clamp(4rem,calc(100dvh-30.5rem),15rem)] sideways:max-h-none sideways:flex-1 sideways:overscroll-contain pt-3 pb-1 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
      >
        <Written talk={talk} />
      </div>
      <div className="shrink-0 p-3">
        <Write
          talk={talk}
          shortcut="Enter"
          box={box}
          onFocus={stopWalking}
          onLeave={(from) => {
            backToTheGame(from)
            setIsPointedAt(false)
          }}
        />
      </div>
    </section>
  )
}

function Opener({
  talk: { unread, hasTownNews },
  onOpen,
}: {
  talk: Talk
  onOpen: () => void
}) {
  const isNew = unread > 0 || hasTownNews
  return (
    <button
      type="button"
      data-over-map
      aria-label={isNew ? 'Messages, something new' : 'Messages'}
      aria-keyshortcuts="Enter T"
      title="Messages (Enter)"
      onClick={onOpen}
      className={cn(
        'touch:hidden pointer-events-auto relative grid size-11 place-items-center rounded-full bg-foreground/45 text-white hover:bg-foreground focus-visible:bg-foreground focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-accent',
        isNew && 'bg-foreground',
      )}
    >
      <MessageIcon className="size-5.5" />
      {unread > 0 ? (
        <span className="absolute -top-1 -right-1 grid h-5.5 min-w-5.5 place-items-center rounded-full bg-destructive px-1 text-xs font-bold text-white tabular-nums">
          {formatCount(unread)}
        </span>
      ) : (
        hasTownNews && (
          <span className="absolute top-0 right-0 size-3 rounded-full border-2 border-white bg-destructive" />
        )
      )}
    </button>
  )
}
