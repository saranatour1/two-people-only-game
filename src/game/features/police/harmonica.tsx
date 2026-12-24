import { cn } from 'cn'
import { useEffect, useRef, useState } from 'react'
import {
  MAX_TUNES,
  TUNE_SHORTENS_JAIL_MS,
  nextTune,
} from '../../../../convex/lib/police'
import type { PolicePlayer } from '../../../../convex/lib/police'
import { Sheet } from '../../ui/sheet'
import { NOTE_MS, blow } from './sounds'
import { Button } from '~/components/ui/button'
import { formatLeft } from '~/lib/format'

const HOLES = [
  'bg-[#2b7074]',
  'bg-[#4871a5]',
  'bg-[#6a4a86]',
  'bg-[#a5302d]',
  'bg-[#a65a22]',
]

/** Listen to a tune, then play it back. Each one is a note longer. */
export function Harmonica({
  cell,
  until,
  onPlayed,
  onClose,
}: {
  cell: PolicePlayer['cell']
  /** The end of the sentence. */
  until: number
  onPlayed: (notes: Array<number>) => Promise<boolean>
  onClose: () => void
}) {
  const { round, notes } = nextTune(cell, until)
  const [lit, setLit] = useState<number | null>(null)
  const [played, setPlayed] = useState<Array<number>>([])
  const [state, setState] = useState<'listen' | 'play' | 'wrong' | 'right'>(
    'listen',
  )
  const [replay, setReplay] = useState(0)
  const tune = notes.join()

  useEffect(() => {
    setState('listen')
    setPlayed([])
    const timers = tune.split(',').flatMap((one, index) => {
      const note = Number(one)
      const at = 700 + index * NOTE_MS
      return [
        setTimeout(() => {
          blow(note)
          setLit(note)
        }, at),
        setTimeout(() => setLit(null), at + NOTE_MS * 0.7),
      ]
    })
    timers.push(
      setTimeout(
        () => setState('play'),
        700 + tune.split(',').length * NOTE_MS,
      ),
    )
    return () => {
      timers.forEach(clearTimeout)
      setLit(null)
    }
  }, [tune, replay])

  const press = (note: number) => {
    if (state !== 'play') return
    blow(note)
    const now = [...played, note]
    if (note !== notes[played.length]) {
      setState('wrong')
      setPlayed([])
      return
    }
    setPlayed(now)
    if (now.length < notes.length) return
    setState('right')
    void onPlayed(now).then((went) => {
      // A tune that does not count is simply played again.
      if (!went) setReplay((count) => count + 1)
    })
  }
  const latest = useRef(press)
  latest.current = press
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const hole = Number(event.key) - 1
      if (!event.repeat && hole in HOLES) latest.current(hole)
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [])

  return (
    <Sheet
      title="Harmonica"
      aside={
        round < MAX_TUNES && (
          <p className="text-sm font-medium tabular-nums">
            −{formatLeft(TUNE_SHORTENS_JAIL_MS)}
          </p>
        )
      }
      className="mb-8 w-[min(26rem,calc(100vw-2rem))] backdrop:bg-black/15"
      onClose={onClose}
    >
      <p role="status" className="mb-3">
        {
          {
            listen: 'Listen.',
            play: 'Your turn.',
            wrong: 'A guard coughs.',
            right: 'A guard hums along.',
          }[state]
        }
      </p>
      <div className="grid grid-cols-5 gap-2 rounded-xl bg-[#aeb4b5] p-2">
        {HOLES.map((color, note) => (
          <button
            key={color}
            type="button"
            aria-label={`Note ${note + 1}`}
            onClick={() => press(note)}
            className={cn(
              'grid h-20 place-items-end justify-center rounded-lg pb-1.5 text-lg font-semibold text-white outline-none focus-visible:outline-3 focus-visible:outline-ring active:brightness-150',
              color,
              lit === note && 'scale-105 brightness-175',
            )}
          >
            {note + 1}
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="mt-3 flex justify-center gap-1.5">
        {notes.map((_, index) => (
          <span
            key={index}
            className={cn(
              'size-2.5 rounded-full',
              index < played.length ? 'bg-primary' : 'bg-border',
            )}
          />
        ))}
      </div>
      {(state === 'wrong' || state === 'play') && (
        <Button
          variant="outline"
          className="mt-3 h-11 w-full text-base"
          onClick={() => setReplay((count) => count + 1)}
        >
          Listen again
        </Button>
      )}
    </Sheet>
  )
}
