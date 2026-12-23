import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { LAZY, SMOOTH, isDue, strain } from './pace'

/**
 * Draws the pictures of a canvas whose own loop is off (`frameloop="never"`):
 * fewer while `isLazy` or while the player uses another window. Asking a
 * `demand` canvas for each one would skip every other on a common screen.
 */
export function Pace({ isLazy }: { isLazy?: () => boolean }) {
  const get = useThree((state) => state.get)
  const every = () => (!document.hasFocus() || isLazy?.() ? LAZY : SMOOTH)
  const latest = useRef(every)
  latest.current = every
  useEffect(() => {
    let last = performance.now()
    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw)
      const since = Math.max(0, now - last) / 1_000
      const { clock, internal, advance } = get()
      if (!internal.active || !isDue(since, latest.current())) return
      last = now
      advance(clock.elapsedTime + since)
    })
    return () => cancelAnimationFrame(frame)
  }, [get])
  return null
}

/**
 * Dots to a pixel of the page, for a computer that cannot keep up: first fewer
 * than a sharp screen has, then fewer than any has. If that did not help, it is
 * not the dots, and they may as well be sharp again.
 */
const DOTS = [1, 0.75, 1]
/** Remembered per place, or it would stutter again after every door. */
const given: Record<'room' | 'town', number> = { room: 0, town: 0 }

/** The `dpr` of a canvas, and what to call when it falls behind. */
export function useDots(place: keyof typeof given, most: number) {
  const [gave, setGave] = useState(given[place])
  const dpr: number | [number, number] = gave ? DOTS[gave - 1] : [1, most]
  const giveIn = () => {
    given[place] = Math.min(gave + 1, DOTS.length)
    setGave(given[place])
  }
  return { dpr, isFast: gave === 0, giveIn }
}

/** Notices a computer that falls behind, one frame after the other. */
export function Strain({
  onStrain,
  isLazy = () => false,
}: {
  onStrain: () => void
  /** Slow on purpose says nothing about the computer. */
  isLazy?: () => boolean
}) {
  const [isTooMuch] = useState(strain)
  const latest = useRef(onStrain)
  latest.current = onStrain
  useFrame((_, delta) => {
    if (isTooMuch(isLazy() || !document.hasFocus() ? 0 : delta))
      latest.current()
  })
  return null
}
