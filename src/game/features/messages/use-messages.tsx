import { useQuery } from 'convex/react'
import { useCallback, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { onDemand } from '../../ui/on-demand'
import type { Additions, FeatureGame } from '../feature'
import { MessageIcon } from '../trouble/icons'
import { useNews } from '../use-news'
import { formatCount } from '~/lib/format'

const NOTICE_LENGTH = 80
const readKey = (userId: string) => `messages-read-${userId}`

const MessageSheet = onDemand(async () => (await import('./sheet')).default)

const shortened = (text: string) =>
  text.length > NOTICE_LENGTH
    ? `${text.slice(0, NOTICE_LENGTH).trimEnd()} …`
    : text

function useReadAt(userId: string | undefined) {
  const [read, setRead] = useState<{ by: string; at: number } | null>(null)
  const markRead = useCallback(
    (at: number) => {
      if (!userId) return
      localStorage.setItem(readKey(userId), String(at))
      setRead({ by: userId, at })
    },
    [userId],
  )
  const readAt =
    read && read.by === userId
      ? read.at
      : userId
        ? Number(localStorage.getItem(readKey(userId)) ?? 0)
        : 0
  return { readAt, markRead }
}

export function useMessages(game: FeatureGame | null): Additions | null {
  const { readAt, markRead } = useReadAt(game?.me._id)
  const unread = useQuery(
    api.messages.unread,
    game?.partner && !game.isOpen ? { after: readAt } : 'skip',
  )
  const fresh = useNews(unread && unread.latest)
  if (!game) return null
  const { partner } = game
  const count = unread?.count ?? 0
  return {
    notice:
      fresh && partner && count > 0
        ? `${partner.name}: ${shortened(fresh.message)}`
        : null,
    apps: [
      {
        id: 'messages',
        label: 'Messages',
        Icon: MessageIcon,
        on: 'both',
        group: 'together',
        count,
        run: game.open,
      },
    ],
    icon:
      partner && count > 0
        ? {
            label:
              count === 1
                ? `Read ${partner.name}’s message`
                : `Read ${partner.name}’s ${formatCount(count)} messages`,
            Icon: MessageIcon,
            leads: true,
            run: game.open,
          }
        : null,
    sheet: game.isOpen && (
      <MessageSheet
        partnerName={partner?.name ?? null}
        onRead={markRead}
        onClose={game.close}
      />
    ),
  }
}
