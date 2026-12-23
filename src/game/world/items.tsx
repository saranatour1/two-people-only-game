import { findItem } from '../../../convex/lib/catalog'
import { Ball, Block, Rod } from './parts'

export const CARDBOARD = '#bd9462'

export function ClosedBox({ size = 0.42 }: { size?: number }) {
  return (
    <group>
      <Block
        at={[0, size * 0.4, 0]}
        size={[size, size * 0.8, size * 0.85]}
        color={CARDBOARD}
        rough={0.9}
        round={0.008}
      />
      <Block
        at={[0, size * 0.8, 0]}
        size={[size * 0.18, 0.006, size * 0.86]}
        color="#e2cfa6"
        rough={0.4}
        round={0.002}
      />
    </group>
  )
}

/** What a player holds. Food comes out of its parcel, toys stay in the box. */
export function Held({ itemId }: { itemId: string }) {
  switch (itemId) {
    case 'kibble':
      return (
        <group>
          <Block
            at={[0, 0.2, 0]}
            size={[0.28, 0.4, 0.15]}
            color="#8a5a33"
            round={0.04}
          />
          <Block
            at={[0, 0.2, 0.077]}
            size={[0.18, 0.18, 0.006]}
            color="#f1e2c4"
            round={0.002}
          />
        </group>
      )
    case 'tuna':
      return (
        <group>
          <Rod
            at={[0, 0.06, 0]}
            radius={0.13}
            height={0.1}
            color="#3f7fa6"
            rough={0.35}
            metal={0.3}
          />
          <Rod
            at={[0, 0.115, 0]}
            radius={0.125}
            height={0.012}
            color="#c9ced0"
            rough={0.25}
            metal={0.9}
          />
        </group>
      )
    case 'stew':
      return (
        <Block
          at={[0, 0.14, 0]}
          size={[0.2, 0.28, 0.07]}
          color="#c4552f"
          rough={0.3}
          round={0.03}
        />
      )
    case 'pate':
      return (
        <group scale={[1.3, 1, 0.9]}>
          <Rod
            at={[0, 0.05, 0]}
            radius={0.1}
            height={0.08}
            color="#d8a24a"
            rough={0.3}
            metal={0.6}
          />
          <Rod
            at={[0, 0.095, 0]}
            radius={0.095}
            height={0.01}
            color="#e79a86"
          />
        </group>
      )
    case 'raw':
      return (
        <group>
          <Rod
            at={[0, 0.06, 0]}
            radius={0.09}
            top={0.15}
            height={0.1}
            color="#d9cdb4"
          />
          <Ball
            at={[-0.04, 0.12, 0.02]}
            size={0.05}
            color="#b03a3a"
            rough={0.4}
          />
          <Ball
            at={[0.05, 0.12, -0.02]}
            size={0.05}
            color="#c14c48"
            rough={0.4}
          />
        </group>
      )
    case 'vet':
      return (
        <group>
          <Rod
            at={[0, 0.13, 0]}
            radius={0.13}
            height={0.24}
            color="#f4f4f0"
            rough={0.4}
          />
          <Rod
            at={[0, 0.26, 0]}
            radius={0.135}
            height={0.03}
            color="#2f6da8"
            rough={0.4}
          />
        </group>
      )
    default:
      return <ClosedBox size={findItem(itemId) ? 0.46 : 0.42} />
  }
}

export function CatTree() {
  return (
    <group>
      <Block
        at={[0, 0.03, 0]}
        size={[0.62, 0.06, 0.62]}
        color="#cbb893"
        rough={1}
      />
      {[0.45, 0.85, 1.25, 1.65].map((y, level) => (
        <group key={y}>
          <Rod
            at={[level % 2 ? 0.15 : -0.15, y - 0.2, 0]}
            radius={0.055}
            height={0.4}
            color="#d8c39a"
            rough={1}
          />
          <Block
            at={[level % 2 ? 0.08 : -0.08, y, 0]}
            size={[0.44, 0.05, 0.42]}
            color="#cbb893"
            rough={1}
          />
        </group>
      ))}
    </group>
  )
}

export function Castle() {
  return (
    <group>
      <Block
        at={[0, 0.25, 0]}
        size={[0.8, 0.5, 0.7]}
        color="#7b3f64"
        rough={1}
      />
      <mesh position={[0, 0.2, 0.352]}>
        <circleGeometry args={[0.17, 24]} />
        <meshStandardMaterial color="#2a1522" />
      </mesh>
      {[-0.36, 0.36].map((x) => (
        <group key={x} position={[x, 0, 0.3]}>
          <Rod
            at={[0, 0.36, 0]}
            radius={0.12}
            height={0.72}
            color="#8b4a72"
            rough={1}
          />
          <Rod
            at={[0, 0.84, 0]}
            radius={0.16}
            top={0.001}
            height={0.26}
            color="#d9a441"
          />
        </group>
      ))}
    </group>
  )
}

export function Wand() {
  return (
    <group rotation={[0, 0.6, 0]}>
      <Rod
        at={[0, 0.02, 0]}
        radius={0.012}
        height={0.7}
        rotation={[0, 0, Math.PI / 2]}
        color="#6e4a32"
      />
      <Ball at={[0.42, 0.04, 0]} size={[0.13, 0.03, 0.06]} color="#d9564a" />
      <Ball at={[0.42, 0.05, 0.06]} size={[0.11, 0.03, 0.04]} color="#e7b13d" />
    </group>
  )
}

export function Mouse() {
  return (
    <group>
      <Ball
        at={[0, 0.07, 0]}
        size={[0.09, 0.07, 0.14]}
        color="#8e979b"
        rough={0.3}
        metal={0.6}
      />
      <Ball at={[-0.05, 0.14, 0.06]} size={0.035} color="#d98a8a" />
      <Ball at={[0.05, 0.14, 0.06]} size={0.035} color="#d98a8a" />
    </group>
  )
}
