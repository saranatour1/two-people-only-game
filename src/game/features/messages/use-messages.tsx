import { cn } from 'cn'
import { useQuery } from 'convex/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { card } from '../../ui/hud'
import { onDemand } from '../../ui/on-demand'
import { TownIcon } from './icons'
import type { Additions, FeatureGame } from '../feature'
import { MessageIcon } from '../trouble/icons'
import { useNews } from '../use-news'
import { Chat } from './chat'

const TownChat = onDemand(async () => (await import('./town-chat')).default)
const NOTICE_LENGTH = 80
const HIDDEN_KEY = 'messages-hidden'
const readKey = (userId: string) => `messages-read-${userId}`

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

function useOpen(isAlone: boolean) {
  const [isHidden, setIsHidden] = useState(
    () => localStorage.getItem(HIDDEN_KEY) !== null,
  )
  const [isOpenAlone, setIsOpenAlone] = useState(false)
  const setIsOpen = (isOpen: boolean) => {
    if (isAlone) return setIsOpenAlone(isOpen)
    if (isOpen) localStorage.removeItem(HIDDEN_KEY)
    else localStorage.setItem(HIDDEN_KEY, 'yes')
    setIsHidden(!isOpen)
  }
  return [isAlone ? isOpenAlone : !isHidden, setIsOpen] as const
}

export function useMessages(game: FeatureGame | null): Additions | null {
  const partner = game?.partner ?? null
  const { readAt, markRead } = useReadAt(game?.me._id)
  const [isOpen, setIsOpen] = useOpen(!partner)
  const [isShown, setIsShown] = useState(false)
  const unread = useQuery(
    api.messages.unread,
    partner && !isShown ? { after: readAt } : 'skip',
  )
  const fresh = useNews(unread && unread.latest)
  const box = useRef<HTMLInputElement>(null)
  const wantsToWrite = useRef(false)
  const [, redraw] = useState(0)
  useEffect(() => {
    if (!wantsToWrite.current || !box.current) return
    wantsToWrite.current = false
    box.current.focus()
  })
  if (!game) return null
  const write = () => {
    wantsToWrite.current = partner !== null
    setIsOpen(true)
    redraw((count) => count + 1)
  }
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
        run: write,
      },
      {
        id: 'town-chat',
        label: 'Town chat',
        Icon: TownIcon,
        on: 'both',
        group: 'together',
        run: game.open,
      },
    ],
    chat: {
      write: partner ? write : game.open,
      panel: (
        <>
          {(partner || isOpen) && (
            <Chat
              partnerName={partner?.name ?? null}
              isOpen={isOpen}
              unread={count}
              box={box}
              onToggle={() => setIsOpen(!isOpen)}
              onShown={setIsShown}
              onRead={markRead}
            />
          )}
          <button
            type="button"
            onClick={game.open}
            className={cn(
              card,
              'pointer-events-auto flex h-10 items-center gap-2.5 px-3.5 font-bold hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-accent',
            )}
          >
            <TownIcon className="size-5" />
            Town chat
          </button>
        </>
      ),
    },
    sheet: game.isOpen && <TownChat onClose={game.close} />,
  }
}
