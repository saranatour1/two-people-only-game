import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from '@ui-sdk/react/calendar'
import { cn } from 'cn'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ArrowIcon } from '../../ui/icons'
import { Sheet } from '../../ui/sheet'
import { createBall } from './ball'
import type { Ball } from './ball'
import {
  daysOf,
  fullName,
  isSunday,
  monthName,
  monthOf,
  notesOn,
  numberOf,
  weekdayName,
  weeksOf,
} from './days'
import type { Notes } from './days'
import { createHand } from './hand'
import { CANVAS_WIDTH_PX, PIXELS, painter } from './paint'

/** Of the board that the ball rolls on, before it is made to fit the screen. */
const BOARD_WIDTH_PX = 476
const HEAD = 116
const ROW = 68
/** What the sheet and the edge of the screen need around it. */
const ROOM_AROUND_SHEET_PX = { x: 72, y: 136 }

const WEEKDAYS = 28

const turn =
  'press grid size-9 shrink-0 place-items-center rounded-xl bg-white focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring data-disabled:opacity-40'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** How much smaller it has to be to fit on the screen. */
function useFit(height: number) {
  const fit = () =>
    Math.min(
      1,
      (window.innerWidth - ROOM_AROUND_SHEET_PX.x) / BOARD_WIDTH_PX,
      (window.innerHeight - ROOM_AROUND_SHEET_PX.y) / height,
    )
  const [, setSize] = useState(fit)
  useEffect(() => {
    const measure = () => setSize(fit())
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  })
  return fit()
}

/**
 * The calendar from close by. The ball lies on the day you look at: click on
 * another one and it rolls there, or pick it up and throw it.
 */
export default function CalendarSheet({
  today,
  notes,
  onClose,
}: {
  today: string
  notes: Notes
  onClose: () => void
}) {
  const [month, setMonth] = useState(() => monthOf(today))
  const [day, setDay] = useState(today)
  const board = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLCanvasElement>(null)
  const grab = useRef<HTMLElement>(null)
  const shadow = useRef<HTMLElement>(null)
  const ball = useRef<Ball>(null)
  const wake = useRef<() => void>(null)
  const height = HEAD + weeksOf(month) * ROW
  const fit = useFit(height)

  // The sheet has opened by now, and put the focus on its first button.
  useEffect(() => {
    board.current!.querySelector<HTMLElement>('td[tabindex="0"]')?.focus()
  }, [])

  useEffect(() => {
    const element = board.current!
    const paint = painter(body.current!)
    const box = element.getBoundingClientRect()
    const scale = box.width / BOARD_WIDTH_PX
    const cells = [
      ...element.querySelectorAll<HTMLElement>('td[data-value]'),
    ].map((cell) => {
      const edge = cell.getBoundingClientRect()
      const hole = cell.querySelector('[data-dimple]')!.getBoundingClientRect()
      const across = (x: number) => (x - box.left) / scale
      const down = (y: number) => (y - box.top) / scale
      return {
        day: cell.dataset.value!,
        x: across(hole.left + hole.width / 2),
        y: down(hole.top + hole.height / 2),
        left: across(edge.left),
        right: across(edge.right),
        top: down(edge.top),
        bottom: down(edge.bottom),
      }
    })
    const made = createBall(
      { width: BOARD_WIDTH_PX, height },
      cells,
      day,
      setDay,
    )
    ball.current = made

    const draw = () => {
      const { x, y, z, scale: size, turned } = made.look()
      const at = `translate(${x}px, ${y}px)`
      body.current!.style.transform = `${at} scale(${size})`
      grab.current!.style.transform = at
      // The higher it is, the further away and the softer its shadow.
      const { style } = shadow.current!
      style.transform = `translate(${x + 0.5 * z}px, ${y + 4 + 0.6 * z}px)`
      style.filter = `blur(${z * 0.03}px)`
      style.opacity = String(0.35 / (1 + z / 150))
      paint(turned)
    }

    let frame = 0
    let last = 0
    const tick = () => {
      const now = performance.now()
      made.pass((now - last) / 1000)
      last = now
      draw()
      frame = made.rests ? 0 : requestAnimationFrame(tick)
    }
    // Nothing runs while it lies still.
    wake.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [month])

  const send = (to: string) => {
    if (calm()) ball.current?.put(to)
    else ball.current?.send(to)
    wake.current?.()
  }

  const pickUp = (event: PointerEvent<HTMLElement>) => {
    const held = ball.current
    if (event.button !== 0 || !held || held.held) return
    event.preventDefault()
    const { pointerId } = event
    const { currentTarget: knob }: { currentTarget: HTMLElement } = event
    const hand = createHand()
    const pointAt = ({
      clientX,
      clientY,
    }: {
      clientX: number
      clientY: number
    }) => {
      const box = board.current!.getBoundingClientRect()
      const scale = box.width / BOARD_WIDTH_PX
      return { x: (clientX - box.left) / scale, y: (clientY - box.top) / scale }
    }
    const from = pointAt(event)
    const at = held.grab()
    knob.setPointerCapture(pointerId)
    knob.dataset.held = ''
    hand.moved(from.x, from.y)
    wake.current?.()

    const letGo = new AbortController()
    const { signal } = letGo
    const drop = () => {
      letGo.abort()
      delete knob.dataset.held
      const { x, y } = hand.speed()
      if (calm()) held.lay()
      else held.drop(x, y)
      wake.current?.()
    }
    knob.addEventListener(
      'pointermove',
      (moved) => {
        const { x, y } = pointAt(moved)
        held.reach(x + at.x - from.x, y + at.y - from.y)
        hand.moved(x, y)
      },
      { signal },
    )
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
      knob.addEventListener(end, drop, { signal })
  }

  const thisMonth = monthOf(today)
  const nextMonth = daysOf(thisMonth, 1)
  const note = notesOn(notes, day).join('. ')
  return (
    <Sheet title="Calendar" onClose={onClose}>
      <div style={{ width: BOARD_WIDTH_PX * fit, height: height * fit }}>
        <div
          ref={board}
          className="relative origin-top-left select-none"
          style={{ width: BOARD_WIDTH_PX, height, transform: `scale(${fit})` }}
        >
          <Calendar
            value={day}
            onValueChange={(to) => {
              if (typeof to === 'string') send(to)
            }}
            month={month}
            onMonthChange={(to) => {
              setMonth(to)
              setDay(to === thisMonth ? today : daysOf(to)[0])
            }}
            min={`${thisMonth}-01`}
            max={nextMonth.at(-1)}
            today={today}
            locale="en-GB"
            weekStartsOn={1}
            weekdayFormat="short"
            showOutsideDays={false}
          >
            <div className="flex h-18 items-center gap-3">
              <div
                aria-live="polite"
                className="mr-auto flex min-w-0 items-center gap-3"
              >
                <span className="text-6xl leading-none font-black tracking-tight tabular-nums">
                  {numberOf(day)}
                </span>
                <span className="grid text-xl leading-tight font-black">
                  {weekdayName(day)}
                  <span className="text-sm leading-snug font-semibold text-muted-foreground">
                    {note}
                  </span>
                </span>
              </div>
              <CalendarPrevious className={turn}>
                <ArrowIcon className="size-5 rotate-180" />
              </CalendarPrevious>
              <CalendarHeading className="text-lg font-black">
                {monthName(`${month}-01`)}
              </CalendarHeading>
              <CalendarNext className={turn}>
                <ArrowIcon />
              </CalendarNext>
            </div>
            <CalendarGrid
              className="absolute inset-x-0 w-full table-fixed border-collapse [&_tbody_tr]:border-t-2"
              style={{ top: HEAD - WEEKDAYS }}
              aria-label={monthName(`${month}-01`)}
            >
              <CalendarWeekdays>
                {(index) => (
                  <CalendarWeekday
                    index={index}
                    className="p-0 text-left align-top text-sm font-bold text-muted-foreground"
                    style={{ height: WEEKDAYS }}
                  />
                )}
              </CalendarWeekdays>
              <CalendarWeeks>
                {({ date }) => {
                  const said = notesOn(notes, date)
                  return (
                    <CalendarDay
                      value={date}
                      className="group relative cursor-pointer p-0 outline-none"
                      style={{ height: ROW }}
                      aria-label={[fullName(date), ...said].join('. ')}
                      // Also when it is chosen already, but the ball has left.
                      onClick={() => send(date)}
                    >
                      <span
                        className={cn(
                          'absolute top-1 left-0 z-1 grid h-5 min-w-5 place-items-center rounded-md px-1 text-sm leading-none font-bold tabular-nums group-data-[selected]:bg-foreground group-data-[selected]:text-background',
                          // Sundays are red on every calendar in Germany.
                          isSunday(date) && 'text-destructive',
                        )}
                      >
                        {numberOf(date)}
                      </span>
                      {notes.has(date) && (
                        <i className="absolute top-2 right-2 z-1 size-2.5 rounded-full bg-second shadow-sm" />
                      )}
                      <i
                        data-dimple
                        className="absolute top-5 left-3.5 size-10.5 rounded-full bg-secondary shadow-[inset_0_4px_0_rgb(42_30_32/0.16)] group-hover:brightness-95 group-focus-visible:outline-3 group-focus-visible:outline-offset-3 group-focus-visible:outline-ring group-data-today:shadow-[inset_0_4px_0_rgb(42_30_32/0.16),0_0_0_2.5px_var(--foreground)]"
                      />
                    </CalendarDay>
                  )
                }}
              </CalendarWeeks>
            </CalendarGrid>
          </Calendar>
          <i
            ref={shadow}
            aria-hidden="true"
            className="pointer-events-none absolute -top-5 -left-5 z-2 size-10 rounded-full bg-foreground"
          />
          <canvas
            ref={body}
            width={PIXELS}
            height={PIXELS}
            aria-hidden="true"
            className="pointer-events-none absolute z-2"
            style={{
              width: CANVAS_WIDTH_PX,
              height: CANVAS_WIDTH_PX,
              top: -CANVAS_WIDTH_PX / 2,
              left: -CANVAS_WIDTH_PX / 2,
            }}
          />
          <i
            ref={grab}
            aria-hidden="true"
            onPointerDown={pickUp}
            className="absolute -top-6 -left-6 z-2 size-12 cursor-grab touch-none rounded-full data-held:cursor-grabbing"
          />
        </div>
      </div>
    </Sheet>
  )
}
