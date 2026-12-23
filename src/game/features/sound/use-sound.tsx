import { useEffect, useRef } from 'react'
import { windowOf } from '../../../../convex/lib/air'
import type { WindowIs } from '../../../../convex/lib/air'
import { setVolume, useVolume } from '../../audio'
import { knock } from '../../sound'
import { loadRecordings } from '../../sounds/recordings'
import { SoundIcon } from '../../ui/icons'
import { PHONE, Sheet } from '../../ui/sheet'
import type { Place } from '../../world/levels'
import type { Additions, FeatureGame } from '../feature'
import { LISTEN_MS, listen } from './outside'
import { useHome } from '../../use-home'

export function useSound(game: FeatureGame | null): Additions | null {
  const air = useHome('air', game ? { householdId: game.house._id } : 'skip')
  const latest = useRef<{ place: Place; window: WindowIs }>({
    place: 'flat',
    window: 'closed',
  })
  latest.current = {
    place: game?.place ?? 'flat',
    window: windowOf(air ?? {}),
  }
  useEffect(loadRecordings, [])
  useEffect(() => {
    const timer = setInterval(
      () => listen(latest.current.place, latest.current.window),
      LISTEN_MS,
    )
    return () => clearInterval(timer)
  }, [])

  if (!game) return null
  return {
    apps: [
      {
        id: 'sound',
        label: 'Sound',
        Icon: SoundIcon,
        on: 'phone',
        group: 'you',
        run: game.open,
      },
    ],
    sheet: game.isOpen ? <Volume onClose={game.close} /> : null,
  }
}

function Volume({ onClose }: { onClose: () => void }) {
  const volume = useVolume()
  const percent = Math.round(volume * 100)
  // Something to hear it by, once you are done moving it.
  const trying = useRef<ReturnType<typeof setTimeout>>(undefined)
  const tryOut = () => {
    clearTimeout(trying.current)
    trying.current = setTimeout(knock, 250)
  }
  useEffect(() => () => clearTimeout(trying.current), [])
  return (
    <Sheet title="Sound" className={PHONE} onClose={onClose}>
      <label className="grid gap-3 pb-2">
        <span className="flex justify-between text-base font-medium">
          Volume
          <output className="tabular-nums">{percent || 'Off'}</output>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={percent}
          onChange={({ target }) => setVolume(target.valueAsNumber / 100)}
          onPointerUp={tryOut}
          onKeyUp={tryOut}
          className="h-11 w-full accent-primary"
        />
        <span className="text-sm text-muted-foreground">
          For everything in the game: the street, the doorbell, your phone. All
          the way to the left is silent.
        </span>
      </label>
    </Sheet>
  )
}
