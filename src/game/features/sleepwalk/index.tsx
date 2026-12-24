import { useEffect, useState } from 'react'
import { useHome } from '../../use-home'
import type { Feature } from '../feature'
import { SleepwalkIcon } from './icons'
import { Sleepwalking } from './sheet'

const NOTICE_MS = 5_000

/**
 * Chores that you do in your sleep, once you have bought them. The walk itself
 * is drawn by the stage, from route.ts.
 */
export const sleepwalk: Feature = {
  use: (game) => {
    const state = useHome(
      'sleep',
      game ? { householdId: game.house._id } : 'skip',
    )
    const partner = game?.partner
    const walks = partner && state?.players[partner.id]?.night?.at
    const [said, setSaid] = useState<string | null>(null)
    const name = partner?.name
    useEffect(() => {
      if (!walks) return setSaid(null)
      setSaid(`${name} is sleepwalking.`)
      const timer = setTimeout(() => setSaid(null), NOTICE_MS)
      return () => clearTimeout(timer)
    }, [walks, name])

    if (!game || !state) return null
    return {
      notice: said,
      apps: [
        {
          id: 'sleepwalk',
          label: 'Sleepwalking',
          Icon: SleepwalkIcon,
          on: 'phone',
          run: game.open,
        },
      ],
      sheet: game.isOpen && (
        <Sleepwalking
          house={game.house}
          habits={state.players[game.me._id]?.habits ?? {}}
          onClose={game.close}
        />
      ),
    }
  },
}
