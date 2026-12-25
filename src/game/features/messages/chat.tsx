import { cn } from 'cn'
import { useId } from 'react'
import type { RefObject } from 'react'
import { card } from '../../ui/hud'
import { ChevronIcon } from '../../ui/icons'
import { stopWalking } from '../../world/walker'
import { EnlargeIcon } from './icons'
import type { Talk } from './rooms'
import { Tabs } from './tabs'
import { Write } from './write'
import { Written } from './written'

const backToTheGame = (from: Element) => from.closest('main')?.focus()

const tool =
  'grid size-9 shrink-0 place-items-center rounded-xl hover:bg-white/15 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent'

export function Chat({
  talk,
  isOpen,
  box,
  onToggle,
  onEnlarge,
}: {
  talk: Talk
  isOpen: boolean
  box: RefObject<HTMLInputElement | null>
  onToggle: () => void
  onEnlarge: () => void
}) {
  const content = useId()
  return (
    <section
      data-over-map
      aria-label="Messages"
      className={cn(
        card,
        'pointer-events-auto max-w-[calc(100vw-2rem)] overflow-hidden',
        isOpen ? 'w-80' : 'w-max',
      )}
    >
      <div className="flex h-11 items-center bg-primary px-1 text-primary-foreground">
        <Tabs talk={talk} isOpen={isOpen} shortcut="R" className="mr-auto" />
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
          aria-label={isOpen ? 'Hide messages' : 'Show messages'}
          title={isOpen ? 'Hide messages' : 'Show messages'}
          aria-expanded={isOpen}
          aria-controls={content}
          onClick={(event) => {
            onToggle()
            backToTheGame(event.currentTarget)
          }}
          className={tool}
        >
          <ChevronIcon className={cn('size-5', !isOpen && 'rotate-180')} />
        </button>
      </div>
      {isOpen && (
        <div id={content}>
          <div
            key={talk.room}
            tabIndex={0}
            className="scrolls max-h-[clamp(4rem,calc(100dvh-27.5rem),15rem)] max-lg:max-h-[clamp(4rem,calc(100dvh-30.5rem),15rem)] pt-3 pb-1 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
          >
            <Written talk={talk} />
          </div>
          <div className="p-3">
            <Write
              talk={talk}
              shortcut="T"
              box={box}
              onFocus={stopWalking}
              onLeave={backToTheGame}
            />
          </div>
        </div>
      )}
    </section>
  )
}
