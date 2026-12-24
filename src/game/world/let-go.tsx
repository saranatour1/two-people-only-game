import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { CanvasTexture, Material, Mesh } from 'three'
import type { Group } from 'three'

export function LetGo({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null)
  useLayoutEffect(() => {
    const all = group.current
    return () =>
      all?.traverse((part) => {
        if (!(part instanceof Mesh)) return
        part.geometry.dispose()
        for (const material of [part.material].flat())
          if (material instanceof Material)
            for (const value of Object.values(material))
              if (value instanceof CanvasTexture) value.dispose()
      })
  }, [])
  return <group ref={group}>{children}</group>
}
