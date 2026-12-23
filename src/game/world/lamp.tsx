import { useFrame } from '@react-three/fiber'
import type { ThreeElements } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils } from 'three'
import type { PointLight } from 'three'
import { daylight } from './daylight'

/** The light of a lamp at home. In the evening it does what the sun did before. */
export function Lamp({
  intensity,
  dark,
  ...rest
}: ThreeElements['pointLight'] & { intensity: number; dark: number }) {
  const light = useRef<PointLight>(null)
  useFrame(() => {
    if (light.current)
      light.current.intensity = MathUtils.lerp(intensity, dark, daylight().dark)
  })
  return <pointLight ref={light} color="#ffc27a" {...rest} />
}
