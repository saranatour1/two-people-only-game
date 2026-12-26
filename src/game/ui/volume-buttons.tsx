import { useId } from 'react'
import type { ReactNode } from 'react'
import { changeVolume, useVolume } from '../audio'
import { beep } from '../sound'
import { MinusIcon, PlusIcon, SoundIcon, SoundOffIcon } from './icons'

const STEP = 0.1

export function VolumeButtons() {
  const percent = Math.round(useVolume() * 100)
  const name = useId()
  const Icon = percent > 0 ? SoundIcon : SoundOffIcon
  return (
    <div
      role="group"
      aria-labelledby={name}
      className="flex h-11 items-center rounded-2xl bg-card text-card-foreground shadow-lg"
    >
      <span id={name} className="sr-only">
        Volume
      </span>
      <Step label="Turn volume down" by={-STEP}>
        <MinusIcon />
      </Step>
      <Icon className="size-5.5" />
      <output className="w-9 text-center text-sm font-bold tabular-nums">
        {percent || 'Off'}
      </output>
      <Step label="Turn volume up" by={STEP}>
        <PlusIcon />
      </Step>
    </div>
  )
}

function Step({
  label,
  by,
  children,
}: {
  label: string
  by: number
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        changeVolume(by)
        beep()
      }}
      className="grid size-11 place-items-center rounded-2xl hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-accent active:bg-secondary"
    >
      {children}
    </button>
  )
}
