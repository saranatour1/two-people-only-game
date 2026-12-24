import { useQuery } from 'convex/react'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { FORUM_NAME } from '../../../../convex/lib/forum'
import type { News } from '../../../../convex/lib/forum'
import type { App, Feature, FeatureGame } from '../feature'
import type { Drafts } from './compose'
import { FetchingSheet } from '../../ui/paws'
import { RantIcon } from './icons'

const Forum = lazy(() => import('./forum'))
const NOTICE_MS = 5_000

const line = ({ from, what }: News) =>
  what === 'answer'
    ? `${from} answered you on ${FORUM_NAME}`
    : `${from} is complaining on ${FORUM_NAME}. It sounds familiar.`

function useNotice(news: News | null | undefined) {
  const [notice, setNotice] = useState<string | null>(null)
  const seen = useRef<number>(undefined)
  const count = news === undefined ? undefined : (news?.count ?? 0)
  useEffect(() => {
    const before = seen.current
    seen.current = count
    if (news && before !== undefined && news.count > before)
      setNotice(line(news))
    else setNotice(null)
  }, [count])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])
  return notice
}

function useForum(game: FeatureGame | null) {
  const mine = useQuery(
    api.forum.mine,
    game ? { householdId: game.house._id } : 'skip',
  )
  const news = mine?.news
  const notice = useNotice(mine ? mine.news : undefined)
  const meId = game?.me._id
  const drafts = useMemo<Drafts>(() => new Map(), [meId])
  const [on, setOn] = useState<App['on']>('phone')

  const inHand = Boolean(game?.isOpen) && on === 'phone'
  const pose = useRef(game?.pose)
  pose.current = game?.pose
  useEffect(() => {
    if (!inHand) return
    pose.current?.('text')
    return () => pose.current?.(null)
  }, [inHand])

  if (!game) return null
  const app = (device: 'phone' | 'computer'): App => ({
    id: `forum-${device}`,
    label: 'Forum',
    count: news?.count,
    Icon: RantIcon,
    on: device,
    run: () => {
      setOn(device)
      game.open()
    },
  })
  return {
    apps: [app('phone'), app('computer')],
    icon: news
      ? {
          label: `New in the ${FORUM_NAME}`,
          detail: `${news.count} ${news.count === 1 ? 'thing' : 'things'} to read`,
          Icon: RantIcon,
          run: app('phone').run,
        }
      : null,
    notice,
    sheet: game.isOpen && (
      <Suspense fallback={<FetchingSheet />}>
        <Forum
          householdId={game.house._id}
          name={mine?.name ?? null}
          news={news ?? null}
          drafts={drafts}
          onClose={game.close}
        />
      </Suspense>
    ),
  }
}

export const forum: Feature = { use: useForum }
