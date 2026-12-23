import type { ReactNode } from 'react'
import { DIAL } from '../../../../convex/lib/air'
import type { WindowIs } from '../../../../convex/lib/air'
import { Block, Rod } from '../../world/parts'
import { View } from '../../world/window'
import { Armchair } from './chair'
import { THERMOSTAT, WINDOW } from './places'
import type { ChairIs } from './places'
import { LivingWindow } from './window'

/** The window that opens, the radiator's knob and the armchair in front of it. */
export default function Scene({
  window,
  dial,
  steam,
  chair,
  mine,
  children,
}: {
  window: WindowIs
  dial: number
  steam: number
  chair: ChairIs
  mine: boolean
  /** Whoever is cold. */
  children?: ReactNode
}) {
  const { x, y, z } = THERMOSTAT
  return (
    <>
      <group
        position={[WINDOW.x, WINDOW.y, WINDOW.z]}
        rotation={[0, Math.PI / 2, 0]}
      >
        <View of="street" width={WINDOW.width} height={WINDOW.height} />
        <LivingWindow window={window} steam={steam} />
      </group>
      <group position={[x, y, z]} rotation={[0, 0, 0]}>
        <group rotation={[0, 0, (-dial / DIAL.length) * Math.PI * 1.5]}>
          <Rod
            at={[0, 0, 0]}
            radius={0.03}
            height={0.1}
            rotation={[Math.PI / 2, 0, 0]}
            color="#ffffff"
            rough={0.3}
          />
          <Block
            at={[0, 0.03, 0.03]}
            size={[0.008, 0.006, 0.03]}
            color={dial > 0 ? '#c5452f' : '#3f6d8c'}
            round={0.001}
          />
        </group>
      </group>
      <Armchair stands={chair} mine={mine} />
      {children}
    </>
  )
}
