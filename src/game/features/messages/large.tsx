import { useEffect, useRef } from 'react'
import { Sheet } from '../../ui/sheet'
import type { Talk } from './rooms'
import { Tabs } from './tabs'
import { Write } from './write'
import { Written } from './written'

export default function Large({
  talk,
  onClose,
}: {
  talk: Talk
  onClose: () => void
}) {
  const box = useRef<HTMLInputElement>(null)
  useEffect(() => {
    box.current?.focus()
  }, [talk.room])
  return (
    <Sheet
      title="Messages"
      aside={<Tabs talk={talk} />}
      className="h-[min(46rem,calc(100dvh-2rem))] w-[min(40rem,calc(100vw-2rem))] *:h-full [&_.scrolls]:flex-1"
      onClose={onClose}
    >
      <div className="grid min-h-full grid-rows-[1fr_auto]">
        <Written key={talk.room} talk={talk} />
        <div className="sticky -bottom-5 -mx-5 -mb-5 bg-card px-5 pt-3 pb-5">
          <Write talk={talk} box={box} />
        </div>
      </div>
    </Sheet>
  )
}
