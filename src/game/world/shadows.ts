import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { isDue } from './pace'

/**
 * Draws the shadows only when they are due, because each time costs as much as
 * the picture itself. `every` is read on every frame: how many seconds they may
 * be old by now, and 0 while something moves that you would see it on.
 */
export function useShadows(every: () => number) {
  const { shadowMap } = useThree((state) => state.gl)
  const since = useRef(Infinity)
  useEffect(() => {
    shadowMap.autoUpdate = false
    return () => {
      shadowMap.autoUpdate = true
    }
  }, [shadowMap])
  useFrame((_, delta) => {
    since.current += delta
    if (!isDue(since.current, every())) return
    since.current = 0
    shadowMap.needsUpdate = true
  })
}
