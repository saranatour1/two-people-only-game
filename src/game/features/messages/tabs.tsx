import { cn } from 'cn'
import { Key } from '../../ui/key'
import { otherThan } from './rooms'
import type { Talk } from './rooms'
import { formatCount } from '~/lib/format'

export function Tabs({
  talk,
  isOpen = true,
  shortcut,
  className,
}: {
  talk: Talk
  isOpen?: boolean
  shortcut?: string
  className?: string
}) {
  const { room, partner, unread, hasTownNews, onSelect } = talk
  return (
    <div
      role="group"
      aria-label="Who to write to"
      className={cn('flex min-w-0 gap-1', className)}
    >
      {(['home', 'town'] as const).map((id) => {
        const isOn = isOpen && id === room
        return (
          <button
            key={id}
            type="button"
            aria-pressed={isOn}
            aria-keyshortcuts={id === otherThan(room) ? shortcut : undefined}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(id)}
            className={cn(
              'flex h-9 min-w-0 items-center gap-1.5 rounded-xl px-2.5 font-bold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent',
              isOn ? 'bg-card text-card-foreground' : 'hover:bg-white/15',
              id === 'town' && 'shrink-0',
            )}
          >
            <span className="truncate">
              {id === 'town' ? 'Town' : (partner?.name ?? 'Home')}
            </span>
            {id === 'home' && unread > 0 && (
              <span
                aria-label={`${formatCount(unread)} new`}
                className="grid h-5.5 min-w-5.5 shrink-0 place-items-center rounded-full bg-destructive px-1 text-xs font-bold text-white tabular-nums"
              >
                {formatCount(unread)}
              </span>
            )}
            {id === 'town' && hasTownNews && (
              <span
                role="img"
                aria-label="New messages"
                className="size-3 shrink-0 rounded-full border-2 border-white bg-destructive"
              />
            )}
            {shortcut && id === otherThan(room) && <Key>{shortcut}</Key>}
          </button>
        )
      })}
    </div>
  )
}
