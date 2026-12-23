import { cn } from 'cn'
import { useEffect } from 'react'
import type { App } from '../features/feature'
import { formatCount } from '~/lib/format'
import { PHONE, Sheet } from './sheet'

/** The pictures on a screen. The phone and the computer both start here. */
export function Apps({
  on,
  apps,
  partnerName,
  onClose,
}: {
  on: 'phone' | 'computer'
  apps: ReadonlyArray<App>
  partnerName: string | null
  onClose: () => void
}) {
  // The key that takes the phone out puts it away again.
  useEffect(() => {
    if (on !== 'phone') return
    const press = ({ code, repeat }: KeyboardEvent) => {
      if (code === 'KeyP' && !repeat) onClose()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [on, onClose])
  const shown = apps.filter((app) => app.on === on || app.on === 'both')
  const press = (app: App) => {
    onClose()
    app.run()
  }

  if (on === 'computer')
    return (
      <Sheet
        title="Computer"
        className="w-[min(36rem,calc(100vw-2rem))]"
        onClose={onClose}
      >
        <ul className="grid grid-cols-5 gap-x-1 gap-y-5 pt-2">
          {shown.map((app) => (
            <Picture
              key={app.id}
              {...app}
              className="size-16"
              onPress={() => press(app)}
            />
          ))}
        </ul>
      </Sheet>
    )
  const groups = [
    { group: undefined, name: 'Every day' },
    {
      group: 'together',
      name: partnerName ? `You and ${partnerName}` : 'The two of you',
    },
    { group: 'paperwork', name: 'Paperwork' },
    { group: 'you', name: 'You' },
  ] as const
  return (
    <Sheet title="Phone" className={PHONE} onClose={onClose}>
      <div className="grid gap-3.5 [@media(max-height:50rem)]:gap-2.5">
        {groups.map(({ group, name }) => {
          const inside = shown.filter((app) => app.group === group)
          return (
            inside.length > 0 && (
              <section key={name} aria-label={name}>
                <h3 className="pb-1 text-[0.8125rem] leading-snug font-semibold text-muted-foreground">
                  {name}
                </h3>
                <ul className="grid grid-cols-4 gap-x-1 gap-y-2.5">
                  {inside.map((app) => (
                    <Picture
                      key={app.id}
                      {...app}
                      className="size-13.5"
                      onPress={() => press(app)}
                    />
                  ))}
                </ul>
              </section>
            )
          )
        })}
      </div>
    </Sheet>
  )
}

function Picture({
  label,
  Icon,
  count = 0,
  className,
  onPress,
}: App & { className: string; onPress: () => void }) {
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-label={count > 0 ? `${label}, ${count} new` : undefined}
        onClick={onPress}
        className="group grid w-full justify-items-center gap-1 text-sm font-medium outline-none"
      >
        <span
          className={cn(
            'relative grid place-items-center rounded-2xl bg-primary text-primary-foreground group-hover:brightness-110 group-focus-visible:outline-3 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring',
            className,
          )}
        >
          <Icon className="size-7" />
          {count > 0 && (
            <span className="absolute -top-1.5 -right-1.5 grid h-5.5 min-w-5.5 place-items-center rounded-full border-2 border-card bg-destructive px-1 text-xs font-semibold text-white tabular-nums">
              {formatCount(count)}
            </span>
          )}
        </span>
        <span className="max-w-full truncate">{label}</span>
      </button>
    </li>
  )
}
