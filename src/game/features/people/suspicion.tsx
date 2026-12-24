import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { SHADY } from '../../../../convex/lib/witnesses'
import { EyeIcon, PhoneIcon } from '../../ui/icons'
import { fillOf, suspicionOf } from './witnesses'

/**
 * What somebody thinks of you, over their head: an eye that fills up while they
 * watch you, and then how long they are still on the phone.
 */
export function Suspicion({
  id,
  isCalling,
  y,
}: {
  id: string
  isCalling: boolean
  y: number
}) {
  const fill = useRef<HTMLSpanElement>(null)
  useFrame(() => {
    fill.current?.style.setProperty('scale', `1 ${fillOf(id)}`)
  })
  const why = suspicionOf(id)
  const Icon = isCalling ? PhoneIcon : EyeIcon
  return (
    <Html
      center
      position={[0, y, 0]}
      zIndexRange={[7, 7]}
      style={{ pointerEvents: 'none' }}
    >
      <div className="flex w-max max-w-72 -translate-y-1/2 items-center gap-2">
        <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-card text-card-foreground shadow-lg">
          <span
            ref={fill}
            className={`absolute inset-0 origin-bottom ${isCalling ? 'bg-destructive' : 'bg-[#f2a65a]'}`}
          />
          <Icon className="relative size-6" />
        </span>
        {isCalling && why && (
          <p
            role="status"
            className="rounded-2xl bg-card px-3.5 py-2 text-base font-medium text-balance text-card-foreground shadow-lg"
          >
            {SHADY[why].call}
          </p>
        )}
      </div>
    </Html>
  )
}
