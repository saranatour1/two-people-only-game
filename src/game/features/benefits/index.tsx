import { moneyDue } from '../../../../convex/lib/benefits'
import { StampIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { useHome } from '../../use-home'
import type { Feature } from '../feature'
import { useNews } from '../use-news'
import { formatMoney } from '~/lib/format'
import { onDemand } from '../../ui/on-demand'

const BenefitsSheet = onDemand(
  async () => (await import('./sheet')).BenefitsSheet,
)

/** Money from the state, for whoever can fill in the forms. */
export const benefits: Feature = {
  use: (game) => {
    const known = useHome(
      'benefits',
      game ? { householdId: game.house._id } : 'skip',
    )
    const now = useNow()
    const news = useNews(
      known === undefined ? undefined : (known?.news ?? null),
    )
    if (!game || !known) return null
    const due = moneyDue(known.papers, now)
    const refused = Object.values(known.papers).some(
      ({ state }) => state === 'refused',
    )
    return {
      notice: news?.text ?? null,
      apps: [
        {
          id: 'benefits',
          label: 'Benefits',
          Icon: StampIcon,
          on: 'both',
          group: 'paperwork',
          run: game.open,
        },
      ],
      icon: due
        ? {
            label: `Collect ${formatMoney(due)} in benefits`,
            Icon: StampIcon,
            run: game.open,
          }
        : refused
          ? {
              label: 'Read the letter from the office',
              detail: 'They refused a form.',
              Icon: StampIcon,
              run: game.open,
            }
          : null,
      sheet: game.isOpen && (
        <BenefitsSheet
          house={game.house}
          papers={known.papers}
          due={due}
          now={now}
          onClose={game.close}
        />
      ),
    }
  },
}
