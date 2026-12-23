import { useFrame, useLoader } from '@react-three/fiber'
import { useRef } from 'react'
import { Color, SRGBColorSpace, TextureLoader } from 'three'
import type { Group, MeshBasicMaterial, Texture } from 'three'
import type { ReactNode, Ref } from 'react'
import { daylight } from './daylight'
import { Block } from './parts'

const WHITE = '#efece4'
const STEEL = '#b9bdbd'
const DAY = new Color('#ffffff')
const DUSK = new Color('#e0a07c')
const NIGHT = new Color('#2a3450')

/** What is around the glass. */
export function WindowFrame({
  width,
  height,
  sill = 0.28,
  strap = height + 0.4,
}: {
  width: number
  height: number
  /** How far the board below it comes into the room. */
  sill?: number
  /** How long the strap of the shutter is, from the top of the window. */
  strap?: number
}) {
  return (
    <group>
      <Block
        at={[0, height / 2 + 0.16, 0.03]}
        size={[width + 0.2, 0.26, 0.1]}
        color={WHITE}
        rough={0.6}
      />
      <Block
        at={[0, -height / 2 - 0.03, sill / 2 - 0.02]}
        size={[width + 0.16, 0.035, sill]}
        color="#e6e2da"
        rough={0.25}
        round={0.01}
      />
      <Block
        at={[width / 2 + 0.16, height / 2 + 0.05 - strap / 2, 0.02]}
        size={[0.02, strap, 0.008]}
        color="#b9ad94"
        round={0.002}
      />
      <Block
        at={[width / 2 + 0.16, height / 2 + 0.15 - strap, 0.03]}
        size={[0.05, 0.16, 0.03]}
        color={WHITE}
      />
    </group>
  )
}

/** A photo of the street or the town, as bright as the hour makes it. */
export function Outside({ map }: { map: Texture }) {
  const picture = useRef<MeshBasicMaterial>(null)
  useFrame(() => {
    const { dark, glow } = daylight()
    picture.current?.color.copy(DAY).lerp(DUSK, glow).lerp(NIGHT, dark)
  })
  return <meshBasicMaterial ref={picture} map={map} toneMapped={false} />
}

/** A picture of what is outside, a step behind the glass. */
export function View({
  of,
  width,
  height,
}: {
  of: string
  width: number
  height: number
}) {
  const view = useLoader(TextureLoader, `/textures/${of}.webp`)
  view.colorSpace = SRGBColorSpace
  return (
    // Its top stays below the wall, or you would see it from above.
    <mesh position={[0, height / 2 - 0.95, -0.4]}>
      <planeGeometry args={[width + 1.4, 1.9]} />
      <Outside map={view} />
    </mesh>
  )
}

/** How wide each half of a window is. */
export const sashOf = (width: number) => width / 2 - 0.05

/** One half of a window, standing on the middle of its lower edge. */
export function Sash({
  width,
  height,
  children,
}: {
  width: number
  height: number
  /** A handle, and anything else on the glass. */
  children?: ReactNode
}) {
  return (
    <group>
      {[-1, 1].map((edge) => (
        <Block
          key={edge}
          at={[(edge * (width - 0.07)) / 2, height / 2, 0]}
          size={[0.07, height, 0.07]}
          color={WHITE}
          rough={0.35}
        />
      ))}
      {[0.035, height - 0.035].map((y) => (
        <Block
          key={y}
          at={[0, y, 0]}
          size={[width, 0.07, 0.07]}
          color={WHITE}
          rough={0.35}
        />
      ))}
      <mesh position={[0, height / 2, 0]}>
        <planeGeometry args={[width - 0.1, height - 0.1]} />
        <meshStandardMaterial
          color="#dbeaf0"
          transparent
          // The streets behind it are drawn later.
          depthWrite={false}
          opacity={0.16}
          roughness={0.05}
        />
      </mesh>
      {children}
    </group>
  )
}

/** On the edge that opens. It hangs down while the window is closed. */
export const Handle = ({
  sash,
  height,
  ref,
}: {
  sash: number
  height: number
  /** To turn it by. */
  ref?: Ref<Group>
}) => (
  <group ref={ref} position={[-sash / 2 + 0.035, height / 2 + 0.04, 0.055]}>
    <Block
      at={[0, -0.04, 0]}
      size={[0.025, 0.13, 0.03]}
      color={STEEL}
      rough={0.3}
      metal={0.8}
    />
  </group>
)

/** A window that stays closed. The one that opens is in features/air. */
export function Window({
  width,
  height,
  ...around
}: Parameters<typeof WindowFrame>[0]) {
  const sash = sashOf(width)
  return (
    <group>
      <View of="view" width={width} height={height} />
      <WindowFrame width={width} height={height} {...around} />
      {[-1, 1].map((side) => (
        <group key={side} position={[(side * width) / 4, -height / 2, 0]}>
          <Sash width={sash} height={height}>
            {side === 1 && <Handle sash={sash} height={height} />}
          </Sash>
        </group>
      ))}
    </group>
  )
}
