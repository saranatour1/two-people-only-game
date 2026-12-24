import { Baked } from './baked'
import { Block } from './parts'
import { sign } from './textures'

const SLAT = 0.12

/** Rolled down over a counter, for as long as nobody stands behind it. */
export function Shutter({
  width,
  from,
  to,
  z,
}: {
  width: number
  /** The height of the counter, and of what it is rolled up under. */
  from: number
  to: number
  z: number
}) {
  const slats = Math.ceil((to - from) / SLAT)
  const tall = (to - from) / slats
  return (
    <>
      <Baked>
        {Array.from({ length: slats }, (_, index) => (
          <Block
            key={index}
            at={[0, from + (index + 0.5) * tall, z]}
            size={[width, tall - 0.008, 0.03]}
            color="#a9afb1"
            metal={0.5}
            rough={0.45}
            round={0.01}
          />
        ))}
        <Block
          at={[0, (from + to) / 2, z - 0.02]}
          size={[width, to - from, 0.01]}
          color="#565c5f"
        />
      </Baked>
      <mesh position={[0, from + (to - from) * 0.55, z + 0.02]}>
        <planeGeometry args={[1.2, 0.3]} />
        <meshStandardMaterial
          map={sign('Geschlossen', '#fff6e2', '#a5302d')}
          roughness={0.7}
        />
      </mesh>
    </>
  )
}
