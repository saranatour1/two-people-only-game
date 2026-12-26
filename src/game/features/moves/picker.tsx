import { asset } from '~/assets'
import { useEffect } from 'react'
import { CrossIcon } from '../../ui/icons'
import { Key } from '../../ui/key'
import type { MoveId } from './moves'

const PICTURES = [
  'run',
  'jump',
  'dodge',
  'crouch',
  'wave',
  'cheer',
  'clap',
  'laugh',
  'dance',
  'groove',
  'shrug',
  'no',
  'sulk',
  'argue',
] as const

const KEYS = [
  { picture: 'run', label: 'Run', key: 'Shift' },
  { picture: 'jump', label: 'Jump', key: 'Space' },
  { picture: 'dodge', label: 'Dodge', key: 'F' },
  { picture: 'crouch', label: 'Crouch', key: 'C' },
] as const

export const GESTURES = [
  { id: 'wave', label: 'Wave' },
  { id: 'cheer', label: 'Cheer' },
  { id: 'clap', label: 'Clap' },
  { id: 'laugh', label: 'Laugh' },
  { id: 'dance', label: 'Dance' },
  { id: 'groove', label: 'Dance slowly' },
  { id: 'shrug', label: 'Shrug' },
  { id: 'no', label: 'No' },
  { id: 'sulk', label: 'Sulk' },
  { id: 'argue', label: 'Argue' },
] as const satisfies ReadonlyArray<{ id: MoveId; label: string }>

export const gestureFor = (code: string): MoveId | null => {
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)
  return digit ? GESTURES[(Number(digit[1]) + 9) % 10].id : null
}

function Picture({ of }: { of: (typeof PICTURES)[number] }) {
  return (
    <span
      aria-hidden="true"
      className="size-14 bg-no-repeat"
      style={{
        backgroundImage: `url(${asset('/moves/pictures.webp')})`,
        backgroundSize: `${PICTURES.length * 100}% 100%`,
        backgroundPosition: `${(PICTURES.indexOf(of) / (PICTURES.length - 1)) * 100}% 0`,
      }}
    />
  )
}

export function MovePicker({
  onGesture,
  onClose,
}: {
  onGesture: (id: MoveId) => void
  onClose: () => void
}) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])
  return (
    <section
      data-over-map
      aria-label="Moves"
      className="absolute bottom-28 left-1/2 z-20 touch:z-30 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap justify-center gap-x-3 rounded-2xl bg-card px-2 pt-1.5 pb-2.5 text-card-foreground shadow-lg"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="press ml-auto hidden size-11 place-items-center rounded-xl focus-visible:outline-3 focus-visible:outline-accent touch:grid"
      >
        <CrossIcon />
      </button>
      <ul className="flex flex-wrap justify-center touch:hidden">
        {KEYS.map(({ picture, label, key }) => (
          <li
            key={key}
            aria-label={`${label}: ${key}`}
            title={label}
            className="grid justify-items-center gap-0.5 py-1"
          >
            <Picture of={picture} />
            <Key>{key}</Key>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap justify-center">
        {GESTURES.map(({ id, label }, index) => (
          <li key={id}>
            <button
              type="button"
              aria-label={label}
              title={label}
              onClick={() => onGesture(id)}
              className="grid justify-items-center gap-0.5 rounded-xl py-1 hover:bg-muted focus-visible:outline-3 focus-visible:outline-accent"
            >
              <Picture of={id} />
              <Key>{(index + 1) % 10}</Key>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
