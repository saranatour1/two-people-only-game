import { useEffect, useRef } from 'react'
import { windowOf } from '../../../../convex/lib/air'
import type { WindowIs } from '../../../../convex/lib/air'
import { useVolume } from '../../audio'
import { loadRecordings } from '../../sounds/recordings'
import { SoundIcon } from '../../ui/icons'
import { PHONE, Sheet } from '../../ui/sheet'
import { VolumeSlider } from '../../ui/volume-buttons'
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
  const percent = Math.round(useVolume() * 100)
  return (
    <Sheet title="Sound" className={PHONE} onClose={onClose}>
      <div className="grid gap-3 pb-2">
        <p className="flex justify-between text-base font-medium">
          Volume
          <output className="tabular-nums">{percent || 'Off'}</output>
        </p>
        <VolumeSlider />
      </div>
    </Sheet>
  )
}
