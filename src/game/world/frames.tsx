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

const WAKING_EVENTS = ['keydown', 'pointerdown', 'wheel'] as const
const AWAKE_AFTER_TOUCH_S = 0.5
const CALMING_SPEED = 4

type PaceProps = {
  name: string
  isLazy?: () => boolean
  most?: () => number
  onStrain: () => void
}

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

const DOTS_PER_PIXEL_STEPS = [1, 0.75, 1]
const given: Record<'room' | 'town', number> = { room: 0, town: 0 }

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
