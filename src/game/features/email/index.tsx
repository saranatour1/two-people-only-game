import { useQuery } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import { EnvelopeIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { onDemand } from '../../ui/on-demand'

export const EmailSheet = onDemand(
  async () => (await import('./sheet')).EmailSheet,
)

export const email: Feature = {
  use: (game) => {
    const mine = useQuery(api.email.mine, game ? {} : 'skip')
    if (!game || !mine || (!mine.canSend && !mine.email)) return null
    return {
      apps: [
        {
          id: 'email',
          label: 'Email',
          Icon: EnvelopeIcon,
          on: 'phone',
          group: 'you',
          run: game.open,
        },
      ],
      sheet: game.isOpen && (
        <EmailSheet confirmed={mine.email} onClose={game.close} />
      ),
    }
  },
}
