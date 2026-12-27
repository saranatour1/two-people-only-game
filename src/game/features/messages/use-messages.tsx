import { useQuery } from '../../use-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '~/lib/api'
import { onDemand } from '../../ui/on-demand'
import { TownIcon } from './icons'
import type { Additions, FeatureGame } from '../feature'
import { MessageIcon } from '../trouble/icons'
import { useNews } from '../use-news'
import { Chat } from './chat'
import { createDrafts } from './drafts'
import { otherThan } from './rooms'
import type { Room, Talk } from './rooms'

const Large = onDemand(async () => (await import('./large')).default)
const NOTICE_LENGTH = 80

const shortened = (text: string) =>
  text.length > NOTICE_LENGTH
    ? `${text.slice(0, NOTICE_LENGTH).trimEnd()} …`
    : text

function useReadAt(key: string | null) {
  const [read, setRead] = useState<{ key: string; at: number } | null>(null)
  const markRead = useCallback(
    (at: number) => {
      if (!key) return
      localStorage.setItem(key, String(at))
      setRead({ key, at })
    },
    [key],
  )
  const readAt =
    read && read.key === key
      ? read.at
      : key
        ? Number(localStorage.getItem(key) ?? 0)
        : 0
  return { readAt, markRead }
}

export function useMessages(game: FeatureGame | null): Additions | null {
  const partner = game?.partner ?? null
  const userId = game?.me._id
  const home = useReadAt(userId ? `messages-read-${userId}` : null)
  const town = useReadAt(userId ? `town-read-${userId}` : null)
  const [isOpen, setIsOpen] = useState(false)
  const [chosen, setChosen] = useState<Room | null>(null)
  const opensOn: Room = partner ? 'home' : 'town'
  const room = chosen ?? opensOn
  const [shown, setShown] = useState<Room | null>(null)
  const unread = useQuery(
    api.messages.unread,
    partner && shown !== 'home' ? { after: home.readAt } : 'skip',
  )
  const townLatest = useQuery(
    api.messages.townLatest,
    game && shown !== 'town' ? {} : 'skip',
  )
  const fresh = useNews(unread && unread.latest)
  const [drafts] = useState(createDrafts)
  const box = useRef<HTMLInputElement>(null)
  const wantsToWrite = useRef(false)
  const [, redraw] = useState(0)
  useEffect(() => {
    if (!wantsToWrite.current || !box.current) return
    wantsToWrite.current = false
    box.current.focus()
  })
  const hide = useCallback(() => setIsOpen(false), [])
  if (!game) return null
  const show = (next: Room) => {
    setChosen(next)
    setIsOpen(true)
  }
  const write = (to: Room) => {
    wantsToWrite.current = to === 'town' || partner !== null
    show(to)
    redraw((count) => count + 1)
  }
  const count = unread?.count ?? 0
  const talk: Talk = {
    room,
    partner,
    unread: count,
    hasTownNews: (townLatest ?? 0) > town.readAt,
    drafts,
    onSelect: (next) => {
      if (box.current && document.activeElement === box.current) write(next)
      else show(next)
    },
    onShown: setShown,
    onRead: { home: home.markRead, town: town.markRead },
  }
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
        run: () => write('home'),
      },
      {
        id: 'town-chat',
        label: 'Town chat',
        Icon: TownIcon,
        on: 'both',
        group: 'together',
        run: () => {
          setChosen('town')
          game.open()
        },
      },
    ],
    chat: {
      isOpen: isOpen && !game.isOpen,
      unread: count,
      write: () => write(isOpen ? room : opensOn),
      swap: () => show(otherThan(room)),
      panel: (
        <Chat
          talk={talk}
          isOpen={isOpen && !game.isOpen}
          box={box}
          readAt={Math.max(home.readAt, town.readAt)}
          onOpen={() => write(opensOn)}
          onHide={hide}
          onEnlarge={() => {
            hide()
            setChosen(room)
            game.open()
          }}
        />
      ),
    },
    sheet: game.isOpen && (
      <Large talk={{ ...talk, onSelect: setChosen }} onClose={game.close} />
    ),
  }
}
