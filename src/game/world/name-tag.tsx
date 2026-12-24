import { Html } from '@react-three/drei'
import { cn } from 'cn'
import { startTransition, useEffect, useState } from 'react'

export function NameTag({ name, second }: { name: string; second: boolean }) {
  const [hasStarted, setHasStarted] = useState(false)
  useEffect(() => startTransition(() => setHasStarted(true)), [])
  if (!hasStarted) return null
  return (
    <Html center zIndexRange={[4, 4]} style={{ pointerEvents: 'none' }}>
      <p
        className={cn(
          'w-max max-w-40 -translate-y-1/2 truncate rounded-full px-2.5 py-0.5 text-sm font-bold text-white shadow-md',
          second ? 'bg-second' : 'bg-primary',
        )}
      >
        {name}
      </p>
    </Html>
  )
}
