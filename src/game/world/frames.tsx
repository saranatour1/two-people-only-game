import { useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import {
  BREATHING_ROOM_S,
  HARDLY_MOVING_S,
  MOVING_S,
  isDue,
  paceOf,
  strain,
} from './pace'
import { readout } from './readout'
import { speedometer } from './speed'

/** What can set something in motion, before anything has moved. */
const WAKING_EVENTS = ['keydown', 'pointerdown', 'wheel'] as const
/** Seconds that every picture is drawn after one of them. */
const AWAKE_AFTER_TOUCH_S = 0.5
/** How quickly it calms down again after something has moved. */
const CALMING_SPEED = 4

type PaceProps = {
  /** What the readout calls this canvas. */
  name: string
  /** No more than `LAZY`, however fast things move. */
  isLazy?: () => boolean
  /** The longest that a picture may stay, for what moves without a mesh. */
  most?: () => number
  /** The computer falls behind. */
  onStrain: () => void
}

/**
 * Draws the pictures of a canvas whose own loop is off (`frameloop="never"`):
 * as many as the fastest thing in it needs, and only a few while nothing but
 * breathing goes on. Asking a `demand` canvas for each one would skip every
 * other on a common screen.
 */
export function Pace(props: PaceProps) {
  const get = useThree((state) => state.get)
  const latest = useRef(props)
  latest.current = props
  useEffect(() => {
    const speedOf = speedometer()
    const isTooMuch = strain()
    let last = performance.now()
    let awakeUntil = last + AWAKE_AFTER_TOUCH_S * 1_000
    let speed = 0
    let wasSmooth = false
    const wake = () => {
      awakeUntil = performance.now() + AWAKE_AFTER_TOUCH_S * 1_000
    }
    const drag = ({ buttons }: PointerEvent) => void (buttons && wake())
    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw)
      const since = Math.max(0, now - last) / 1_000
      const { clock, internal, advance, scene, camera, gl } = get()
      const { name, isLazy, most, onStrain } = latest.current
      const needs = now < awakeUntil ? MOVING_S : paceOf(speed)
      const least =
        !document.hasFocus() || isLazy?.() ? HARDLY_MOVING_S : MOVING_S
      const every = Math.max(
        least,
        Math.min(needs, most?.() ?? BREATHING_ROOM_S),
      )
      if (!internal.active || !isDue(since, every)) return
      last = now
      readout?.begin(gl)
      advance(clock.elapsedTime + since)
      readout?.end(name, gl, scene)
      speed = Math.max(
        speedOf(scene, camera, since),
        speed * Math.exp(-CALMING_SPEED * since),
      )
      // Slow on purpose says nothing about the computer.
      const isSmooth = every === MOVING_S
      if (isSmooth && wasSmooth && isTooMuch(since)) onStrain()
      wasSmooth = isSmooth
    })
    for (const touch of WAKING_EVENTS)
      window.addEventListener(touch, wake, { capture: true, passive: true })
    window.addEventListener('pointermove', drag, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      for (const touch of WAKING_EVENTS)
        window.removeEventListener(touch, wake, { capture: true })
      window.removeEventListener('pointermove', drag)
    }
  }, [get])
  return null
}

/**
 * Dots to a pixel of the page, for a computer that cannot keep up: first fewer
 * than a sharp screen has, then fewer than any has. If that did not help, it is
 * not the dots, and they may as well be sharp again.
 */
const DOTS_PER_PIXEL_STEPS = [1, 0.75, 1]
/** Remembered per place, or it would stutter again after every door. */
const given: Record<'room' | 'town', number> = { room: 0, town: 0 }

/** The `dpr` of a canvas, and what to call when it falls behind. */
export function useDots(place: keyof typeof given, most: number) {
  const [gave, setGave] = useState(given[place])
  const dpr: number | [number, number] = gave
    ? DOTS_PER_PIXEL_STEPS[gave - 1]
    : [1, most]
  const giveIn = () => {
    given[place] = Math.min(gave + 1, DOTS_PER_PIXEL_STEPS.length)
    setGave(given[place])
  }
  return { dpr, isFast: gave === 0, giveIn }
}
