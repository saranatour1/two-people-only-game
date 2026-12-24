import { Suspense, lazy, useMemo } from 'react'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import type { Additions, FeatureGame } from '../feature'
import { dayAt, notesFrom } from './days'
import { CALENDAR_SPOT } from './places'

const OnTheWall = lazy(() => import('./scene'))
const CalendarSheet = lazy(() => import('./sheet'))

export function useCalendar(game: FeatureGame | null): Additions | null {
  const args = game ? { householdId: game.house._id } : 'skip'
  const due = useHome('tax', args)?.due ?? null
  const papers = useHome('benefits', args)?.papers
  const now = useNow()
  const isOpen = game?.isOpen ?? false
  const notes = useMemo(
    () => (isOpen ? notesFrom({ tax: due, papers: papers ?? {} }, now) : null),
    [isOpen, due, papers, now],
  )
  if (!game) return null
  const today = dayAt(now)
  return {
    spots:
      game.place === 'flat' && game.doing.state === 'free' && !game.seat
        ? [
            {
              id: 'calendar',
              ...CALENDAR_SPOT,
              label: 'Calendar',
              run: game.open,
            },
          ]
        : [],
    scenes: { flat: <OnTheWall today={today} /> },
    sheet: notes && (
      <Suspense>
        <CalendarSheet today={today} notes={notes} onClose={game.close} />
      </Suspense>
    ),
  }
}
