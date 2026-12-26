import { useMutation } from 'convex/react'
import { useEffect, useState } from 'react'
import type { Renamed } from '../../../convex/lib/names'
import { useCallWhileClosing } from '../use-call-while-closing'
import { Card } from './entry'
import { Paws } from './paws'
import { Button } from '~/components/ui/button'
import { api } from '~/lib/api'

const SEARCH_AGAIN_MS = 30_000

export function FindFlatmate({
  onRenamed,
  onClose,
}: {
  onRenamed: (names: Renamed) => void
  onClose: () => void
}) {
  const search = useMutation(api.flatmates.search)
  const stop = useMutation(api.flatmates.stop)
  const callWhileClosing = useCallWhileClosing()
  const [isAlone, setIsAlone] = useState(false)

  useEffect(() => {
    let isAsking = false
    let isOver = false
    const ask = async () => {
      if (isAsking) return
      isAsking = true
      try {
        onRenamed(await search())
        if (!isOver) setIsAlone(true)
      } catch (error) {
        console.error(error)
      } finally {
        isAsking = false
      }
    }
    const askWhenSeen = () => {
      if (!document.hidden) void ask()
    }
    const leave = () => void callWhileClosing(api.flatmates.stop, {})
    void ask()
    const timer = setInterval(() => void ask(), SEARCH_AGAIN_MS)
    document.addEventListener('visibilitychange', askWhenSeen)
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', askWhenSeen)
    return () => {
      isOver = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', askWhenSeen)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', askWhenSeen)
      stop().catch(() => undefined)
    }
  }, [search, stop, callWhileClosing, onRenamed])

  return (
    <Card
      title="Looking for a flatmate"
      about={
        isAlone
          ? 'Nobody else is looking right now. When somebody does, you move in together and get a pet. Keep this page open.'
          : null
      }
    >
      <Paws className="h-8 justify-self-start" />
      <Button
        autoFocus
        variant="outline"
        className="h-12 text-base"
        onClick={onClose}
      >
        Stop looking
      </Button>
    </Card>
  )
}
