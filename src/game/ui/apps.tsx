import { cn } from 'cn'
import { useEffect } from 'react'
import type { App } from '../features/feature'
import { formatCount } from '~/lib/format'
import { PHONE, Sheet } from './sheet'
import { useTouch } from '../touch'
import { Tile, Tiles } from './tiles'
import { VolumeOnPhone } from './volume-buttons'

export function Apps({
  on,
  apps,
  onClose,
}: {
  on: 'phone' | 'computer'
  apps: ReadonlyArray<App>
  onClose: () => void
}) {
  useEffect(() => {
    if (on !== 'phone') return
    const press = ({ code, repeat }: KeyboardEvent) => {
      if (code === 'KeyP' && !repeat) onClose()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [on, onClose])
  const touch = useTouch()
  const shown = apps.filter(
    (app) =>
      (app.on === on || app.on === 'both') && !(touch && app.id === 'sound'),
  )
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
        <Tiles className="grid grid-cols-5 gap-x-1 gap-y-5 pt-2">
          {shown.map((app) => (
            <Picture
              key={app.id}
              {...app}
              className="size-16 bg-primary text-primary-foreground"
              onPress={() => press(app)}
            />
          ))}
        </Tiles>
      </Sheet>
    )
  return (
    <Sheet
      title="Phone"
      aside={<VolumeOnPhone />}
      className={cn(PHONE, 'sideways:w-[min(28.25rem,calc(100vw-2rem))]')}
      onClose={onClose}
    >
      <Tiles className="grid grid-cols-4 gap-x-1 gap-y-4 pt-1 sideways:grid-cols-7 sideways:gap-y-2.5 sideways:pt-0">
        {GROUPS.flatMap(({ group, color }) =>
          shown
            .filter((app) => app.group === group)
            .map((app) => (
              <Picture
                key={app.id}
                {...app}
                className={cn('size-14 touch:size-11', color)}
                onPress={() => press(app)}
              />
            )),
        )}
      </Tiles>
    </Sheet>
  )
}

const GROUPS = [
  { group: undefined, color: 'bg-accent text-accent-foreground' },
  { group: 'together', color: 'bg-berry text-white' },
  { group: 'paperwork', color: 'bg-sea text-white' },
  { group: 'you', color: 'bg-plum text-white' },
] as const

function Picture({
  id,
  label,
  Icon,
  count = 0,
  className,
  onPress,
}: App & { className: string; onPress: () => void }) {
  return (
    <li className="min-w-0">
      <Tile
        value={id}
        aria-label={count > 0 ? `${label}, ${count} new` : undefined}
        onClick={onPress}
        className="group grid w-full justify-items-center gap-2 text-[0.8125rem] touch:gap-1.5 font-semibold outline-none"
      >
        <span
          className={cn(
            'press relative grid place-items-center rounded-2xl group-focus-visible:outline-3 group-focus-visible:outline-offset-5 group-focus-visible:outline-ring',
            className,
          )}
        >
          <Icon className="size-7 touch:size-6 transition-transform duration-150 ease-out group-hover:-translate-y-0.5 group-hover:scale-112 motion-reduce:transition-none [&[fill^='#']]:fill-current" />
          {count > 0 && (
            <span className="absolute -top-1.5 -right-1.5 grid h-5.5 min-w-5.5 place-items-center rounded-full bg-destructive px-1 text-xs font-bold text-white tabular-nums shadow-sm">
              {formatCount(count)}
            </span>
          )}
        </span>
        <span className="max-w-full truncate max-sm:text-xs sideways:text-[0.6875rem]">
          {label}
        </span>
      </Tile>
    </li>
  )
}
