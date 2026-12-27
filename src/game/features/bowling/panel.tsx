import { cn } from 'cn'
import { FRAMES, PINS, framesOf } from '../../../../convex/lib/bowling'
import { BarButton } from '../../ui/bar-button'
import { card } from '../../ui/hud'
import { ArrowIcon } from '../../ui/icons'
import { Key } from '../../ui/key'
import type { Aiming } from './aim'
import { marksOf } from './says'

type Player = { name: string; pins: ReadonlyArray<number>; isUp: boolean }

export function Panel({
  players,
  aiming,
  onMove,
  onAct,
  onStop,
}: {
  players: ReadonlyArray<Player>
  aiming: Aiming | null
  onMove: (by: number) => () => void
  onAct: () => void
  onStop: () => void
}) {
  return (
    <section
      data-over-map
      aria-label="Bowling"
      className={cn(
        card,
        'absolute bottom-5 left-1/2 z-20 grid w-[min(27rem,calc(100vw-2rem))] -translate-x-1/2 gap-3 px-4 py-3.5 touch:bottom-3',
      )}
    >
      <Scores players={players} />
      {aiming && (
        <div className="flex flex-wrap items-center gap-2.5">
          {aiming.aim === null && (
            <>
              <BarButton onClick={onMove(-1)}>
                <Key>A</Key>
                <ArrowIcon className="size-5 rotate-180" />
                <span className="sr-only">Step to the left</span>
              </BarButton>
              <BarButton onClick={onMove(1)}>
                <Key>D</Key>
                <ArrowIcon className="size-5" />
                <span className="sr-only">Step to the right</span>
              </BarButton>
            </>
          )}
          <BarButton strong onClick={onAct}>
            <Key>E</Key>
            {aiming.aim === null ? 'Aim there' : 'Throw'}
          </BarButton>
          <button
            type="button"
            onClick={onStop}
            className="ml-auto flex h-11 items-center gap-2 rounded-lg text-sm font-semibold hover:underline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ring"
          >
            <Key className="max-sm:hidden">Q</Key>
            Stop
          </button>
        </div>
      )}
    </section>
  )
}

const FRAME_NUMBERS = Array.from({ length: FRAMES }, (_, frame) => frame)

const Scores = ({ players }: { players: ReadonlyArray<Player> }) => (
  <table className="w-full table-fixed text-center text-sm tabular-nums">
    <caption className="sr-only">
      Score. Every frame has two throws at {PINS} pins.
    </caption>
    <colgroup>
      <col className="w-[30%]" />
      <col span={FRAMES} />
    </colgroup>
    <thead className="sr-only">
      <tr>
        <th>Player</th>
        {FRAME_NUMBERS.map((frame) => (
          <th key={frame}>Frame {frame + 1}</th>
        ))}
      </tr>
    </thead>
    <tbody>
      {players.map(({ name, pins, isUp }) => {
        const frames = framesOf(pins)
        return (
          <tr key={name}>
            <th
              scope="row"
              aria-current={isUp || undefined}
              className={cn(
                'truncate rounded-lg px-2 text-left text-base font-semibold',
                isUp && 'bg-accent',
              )}
            >
              {name}
            </th>
            {FRAME_NUMBERS.map((frame) => (
              <td key={frame} className="p-1">
                <div className="grid h-11 content-center rounded-lg bg-secondary leading-tight">
                  <span className="font-semibold">
                    {frames[frame] ? marksOf(frames[frame].pins) : ''}
                  </span>
                  <span className="text-base font-bold">
                    {frames[frame]?.score ?? ''}
                  </span>
                </div>
              </td>
            ))}
          </tr>
        )
      })}
    </tbody>
  </table>
)
