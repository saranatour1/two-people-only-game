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
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { CrossIcon } from '../../ui/icons'
import { stopWalking } from '../../world/walker'
import { createBall } from './ball'
import type { Ball } from './ball'
import './calendar.css'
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
import { PIXELS, painter } from './paint'

const WIDTH = 540
/** For five weeks. A month with a sixth one is a row longer. */
const HEIGHT = 540
const ROW = 68
/** Left free around it on a small screen. */
const AROUND = 32

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** How much smaller it has to be to fit on the screen. */
function useFit(height: number) {
  const fit = () =>
    Math.min(
      1,
      (window.innerWidth - AROUND) / WIDTH,
      (window.innerHeight - AROUND) / height,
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
  const dialog = useRef<HTMLDialogElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const ball = useRef<Ball>(null)
  const wake = useRef<() => void>(null)
  const height = HEIGHT + Math.max(0, weeksOf(month) - 5) * ROW
  const fit = useFit(height)

  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    element.showModal()
    element.querySelector<HTMLElement>('.cal-day[tabindex="0"]')?.focus()
    return () => element.close()
  }, [])

  useEffect(() => {
    const element = paper.current!
    const find = <E extends HTMLElement>(name: string) =>
      element.querySelector<E>(name)!
    const body = find<HTMLCanvasElement>('.cal-ball')
    const grab = find('.cal-grab')
    const shadow = find('.cal-shadow')
    const contact = find('.cal-contact')
    const paint = painter(body)

    const box = element.getBoundingClientRect()
    const scale = box.width / WIDTH
    const cells = [
      ...element.querySelectorAll<HTMLElement>('.cal-day[data-value]'),
    ].map((cell) => {
      const edge = cell.getBoundingClientRect()
      const hole = cell.querySelector('.cal-dimple')!.getBoundingClientRect()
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
    const made = createBall({ width: WIDTH, height }, cells, day, setDay)
    ball.current = made

    const draw = () => {
      const { x, y, z, scale: size, turned } = made.look()
      const at = `translate(${x}px, ${y}px)`
      body.style.transform = `${at} scale(${size})`
      grab.style.transform = at
      // The higher it is, the further away and the softer its shadow.
      const off = 4.5 + 0.66 * z
      shadow.style.transform = `translate(${x + off}px, ${y + off}px) rotate(45deg) scale(${1.3 + z * 0.0022}, ${1 + z * 0.0022})`
      shadow.style.filter = `blur(${1.6 + z * 0.07}px)`
      shadow.style.opacity = String(0.52 / (1 + z / 115))
      contact.style.transform = `translate(${x + 1.5}px, ${y + 1.5}px)`
      contact.style.opacity = String(Math.max(0, 1 - z / 12))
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
    const grab: HTMLElement = event.currentTarget
    const hand = createHand()
    const pointAt = ({
      clientX,
      clientY,
    }: {
      clientX: number
      clientY: number
    }) => {
      const box = paper.current!.getBoundingClientRect()
      const scale = box.width / WIDTH
      return { x: (clientX - box.left) / scale, y: (clientY - box.top) / scale }
    }
    const from = pointAt(event)
    const at = held.grab()
    grab.setPointerCapture(pointerId)
    grab.dataset.held = ''
    hand.moved(from.x, from.y)
    wake.current?.()

    const letGo = new AbortController()
    const { signal } = letGo
    const drop = () => {
      letGo.abort()
      delete grab.dataset.held
      const { x, y } = hand.speed()
      if (calm()) held.lay()
      else held.drop(x, y)
      wake.current?.()
    }
    grab.addEventListener(
      'pointermove',
      (moved) => {
        const { x, y } = pointAt(moved)
        held.reach(x + at.x - from.x, y + at.y - from.y)
        hand.moved(x, y)
      },
      { signal },
    )
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
      grab.addEventListener(end, drop, { signal })
  }

  const thisMonth = monthOf(today)
  const nextMonth = daysOf(thisMonth, 1)
  const note = notesOn(notes, day).join('. ')
  return (
    <dialog
      ref={dialog}
      aria-label="Calendar"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (dialog.current?.open === false) onClose()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose()
      }}
      className="m-auto max-h-none max-w-none overflow-visible bg-transparent p-0 backdrop:bg-foreground/55"
      style={{ width: WIDTH * fit, height: height * fit }}
    >
      <div
        ref={paper}
        className="cal"
        style={{ width: WIDTH, height, transform: `scale(${fit})` }}
      >
        <Calendar
          className="cal-page"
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
          <div className="cal-head">
            <div className="cal-caption" aria-live="polite">
              <span className="cal-date">{numberOf(day)}</span>
              <span className="cal-weekday">
                <span className="cal-note">{note}</span>
                {weekdayName(day)}
              </span>
            </div>
            <div className="cal-turn">
              <CalendarPrevious className="cal-button">
                <Arrow left />
              </CalendarPrevious>
              <CalendarHeading className="cal-month">
                {monthName(`${month}-01`)}
              </CalendarHeading>
              <CalendarNext className="cal-button">
                <Arrow />
              </CalendarNext>
            </div>
          </div>
          <CalendarGrid
            className="cal-grid"
            aria-label={monthName(`${month}-01`)}
          >
            <CalendarWeekdays>
              {(index) => <CalendarWeekday index={index} className="cal-wd" />}
            </CalendarWeekdays>
            <CalendarWeeks>
              {({ date }) => {
                const said = notesOn(notes, date)
                return (
                  <CalendarDay
                    value={date}
                    className="cal-day"
                    aria-label={[fullName(date), ...said].join('. ')}
                    data-sunday={isSunday(date) ? '' : undefined}
                    // Also when it is chosen already, but the ball has left.
                    onClick={() => send(date)}
                  >
                    <span className="cal-num">{numberOf(date)}</span>
                    {notes.has(date) && <i className="cal-mark" />}
                    <i className="cal-dimple" />
                  </CalendarDay>
                )
              }}
            </CalendarWeeks>
          </CalendarGrid>
        </Calendar>
        <i className="cal-shadow" aria-hidden="true" />
        <i className="cal-contact" aria-hidden="true" />
        <canvas
          className="cal-ball"
          width={PIXELS}
          height={PIXELS}
          aria-hidden="true"
        />
        <i className="cal-grab" aria-hidden="true" onPointerDown={pickUp} />
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="cal-button cal-close"
        >
          <CrossIcon />
        </button>
      </div>
    </dialog>
  )
}

const Arrow = ({ left = false }: { left?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
)
