import { useQuery } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import { isOpenAgain, moneyDue } from '../../../../convex/lib/benefits'
import { StampIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import type { Feature } from '../feature'
import { useNews } from '../use-news'
import { BenefitsSheet } from './sheet'
import { formatMoney } from '~/lib/format'

/** Money from the state, for whoever can fill in the forms. */
export const benefits: Feature = {
  use: (game) => {
    const known = useQuery(
      api.benefits.current,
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
      // Applied for, refused or still paid. Over only once all of it is fetched.
      pending: Object.values(known.papers).some(
        (paper) => !isOpenAgain(paper, now),
      ),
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
            label: `${formatMoney(due)} from the state`,
            detail: 'Pick it up in Benefits',
            Icon: StampIcon,
            run: game.open,
          }
        : refused
          ? {
              label: 'A letter from the office',
              detail: 'They refused a form',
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
