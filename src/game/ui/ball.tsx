import { useEffect, useLayoutEffect, useRef } from 'react'
import { STEP, lieAt, roll, spotOn } from './roll'
import type { Rolling } from './roll'

/** Two dots, so that you can see it roll. */
const DOTS = [
  [-0.62, 0.12, 0.775],
  [-0.24, 0.5, 0.832],
] as const

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Lies in the hollow of whatever is chosen, and rolls there when that changes.
 * It goes in a box that is `relative`. Only for the eye: what it lies on says
 * by itself that it is chosen.
 */
export function Ball({
  on,
  size = 16,
}: {
  /** Finds what it lies on, inside of that box. */
  on: string
  size?: number
}) {
  const element = useRef<HTMLSpanElement>(null)
  const aim = useRef<() => void>(null)

  useEffect(() => {
    const ball = element.current!
    const box = ball.parentElement!
    let now: Rolling | null = null
    let frame = 0
    let last = 0
    let spare = 0

    const target = () => {
      const hollow = box.querySelector(on)?.getBoundingClientRect()
      if (!hollow?.width) return null
      const around = box.getBoundingClientRect()
      // A sheet is a little smaller while it opens.
      const scale = around.width / box.offsetWidth || 1
      return {
        x: (hollow.x + hollow.width / 2 - around.x) / scale,
        y: (hollow.y + hollow.height / 2 - around.y) / scale,
      }
    }
    const draw = () => {
      ball.style.visibility = now ? 'visible' : 'hidden'
      if (!now) return
      ball.style.transform = `translate(${now.x - size / 2}px, ${now.y - size / 2}px)`
      for (const [index, dot] of DOTS.entries()) {
        const { x, y, z } = spotOn(now.turned, dot)
        const { style } = ball.children[index] as HTMLElement
        style.transform = `translate(${(x * size) / 2}px, ${(y * size) / 2}px)`
        style.opacity = String(Math.min(1, Math.max(0, z * 3)))
      }
    }
    const tick = (at: number) => {
      const to = target()
      spare += Math.min((at - last) / 1_000, 1 / 4)
      last = at
      let still = !to || !now
      for (; to && now && spare >= STEP; spare -= STEP) {
        const next = roll(now, to, size / 2)
        still = next === now
        now = next
      }
      draw()
      frame = still ? 0 : requestAnimationFrame(tick)
    }
    aim.current = () => {
      const to = target()
      if (!to || !now || calm()) {
        now = to && { ...lieAt(to), turned: now?.turned ?? lieAt(to).turned }
        draw()
      } else if (!frame) {
        last = performance.now()
        spare = 0
        frame = requestAnimationFrame(tick)
      }
    }
    const again = () => aim.current?.()
    // When the lines break elsewhere, it moves along and does not roll.
    const resized = new ResizeObserver(() => {
      if (!frame) now = null
      again()
    })
    resized.observe(box)
    box.addEventListener('focusin', again)
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      box.removeEventListener('focusin', again)
    }
  }, [on, size])
  useLayoutEffect(() => aim.current?.())

  return (
    <span
      ref={element}
      aria-hidden="true"
      className="ball pointer-events-none invisible absolute top-0 left-0 z-10"
      style={{ width: size, height: size }}
    >
      {DOTS.map(([x]) => (
        <Dot key={x} size={size} />
      ))}
    </span>
  )
}

const Dot = ({ size }: { size: number }) => (
  <span
    className="absolute rounded-full bg-foreground"
    style={{ width: size / 5, height: size / 5, inset: size * 0.4 }}
  />
)
