import { cn } from 'cn'
import { useEffect } from 'react'
import type { App } from '../features/feature'
import { Sheet } from './sheet'

/** The pictures on a screen. The phone and the computer both start here. */
export function Apps({
  on,
  apps,
  onClose,
}: {
  on: 'phone' | 'computer'
  apps: ReadonlyArray<App>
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
  return (
    <Sheet
      title={on === 'phone' ? 'Phone' : 'Computer'}
      className={
        on === 'phone'
          ? 'mr-6 mb-6 h-[min(34rem,calc(100dvh-3rem))] w-72 rounded-[2.25rem] border-8 border-[#17191b] backdrop:bg-black/15'
          : 'w-[min(36rem,calc(100vw-2rem))]'
      }
      onClose={onClose}
    >
      <ul
        className={cn(
          'grid gap-x-1 gap-y-5 pt-2',
          on === 'phone' ? 'grid-cols-3' : 'grid-cols-5',
        )}
      >
        {apps
          .filter((app) => app.on === on || app.on === 'both')
          .map(({ id, label, Icon, run }) => (
            <li key={id} className="min-w-0">
              <button
                type="button"
                onClick={() => {
                  onClose()
                  run()
                }}
                className="group grid w-full justify-items-center gap-1.5 text-sm font-medium outline-none"
              >
                <span className="grid size-16 place-items-center rounded-2xl bg-primary text-primary-foreground group-hover:brightness-110 group-focus-visible:outline-3 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring">
                  <Icon className="size-8" />
                </span>
                <span className="max-w-full truncate">{label}</span>
              </button>
            </li>
          ))}
      </ul>
    </Sheet>
  )
}
