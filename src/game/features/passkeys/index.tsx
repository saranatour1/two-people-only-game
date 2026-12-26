import { canUsePasskeys } from '../../passkeys'
import { KeyIcon } from '../../ui/icons'
import type { Feature } from '../feature'
import { PasskeysSheet } from './sheet'

export const passkeys: Feature = {
  use: (game) => {
    if (!game || !canUsePasskeys()) return null
    return {
      apps: [
        {
          id: 'passkeys',
          label: 'Passkeys',
          Icon: KeyIcon,
          on: 'phone',
          group: 'you',
          run: game.open,
        },
      ],
      sheet: game.isOpen && <PasskeysSheet onClose={game.close} />,
    }
  },
}
