import { Canvas } from '@react-three/fiber'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { findItem } from '../../convex/lib/catalog'
import { Cat } from './cat'
import type { House } from './types'

type RoomProps = {
  house: House
  hungry: boolean
  bored: boolean
  onTrash: () => void
  onBox: () => void
  onBowl: () => void
}

const WALL = '#2f6f73'
const WALL_SIDE = '#285f63'
const CARDBOARD = '#c79a63'
const CARDBOARD_DARK = '#a87c49'

export default function Room({
  house,
  hungry,
  bored,
  onTrash,
  onBox,
  onBowl,
}: RoomProps) {
  const parcels = Object.entries(house.inventory)
    .flatMap(([itemId, amount]) =>
      findItem(itemId)?.kind === 'toy' ? Array(amount).fill(itemId) : [],
    )
    .slice(0, 4)
  const hasFood = Object.entries(house.inventory).some(
    ([itemId, amount]) => amount > 0 && findItem(itemId)?.kind === 'food',
  )

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [6.2, 5.4, 9], fov: 38 }}
      onCreated={({ camera }) => camera.lookAt(0.35, 0.8, -0.2)}
      aria-label={`${house.petName}'s room`}
      role="img"
    >
      <color attach="background" args={['#163b40']} />
      <hemisphereLight args={['#fff1d6', '#1d4a4f', 1.5]} />
      <directionalLight
        position={[4, 7, 5]}
        intensity={2.2}
        color="#ffe2b0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />

      <Shell />
      <Sofa />
      <Plant />

      <Clickable onClick={onBowl}>
        <group position={[1.7, 0, 1.5]}>
          <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.36, 0.28, 0.22, 32]} />
            <meshStandardMaterial color="#e9eef0" />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.29, 0.29, 0.06, 32]} />
            <meshStandardMaterial color={hasFood ? '#8a4b2a' : '#9fb0b5'} />
          </mesh>
        </group>
      </Clickable>

      <Clickable onClick={onTrash}>
        <group position={[3.1, 0, -2.2]}>
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.34, 1, 24]} />
            <meshStandardMaterial
              color="#8d9ba0"
              metalness={0.4}
              roughness={0.5}
            />
          </mesh>
          <mesh
            position={[0.1, 1.05, 0]}
            rotation={[0.3, 0.5, 0.35]}
            castShadow
          >
            <boxGeometry args={[0.5, 0.36, 0.42]} />
            <meshStandardMaterial color={CARDBOARD} />
          </mesh>
        </group>
      </Clickable>

      <Clickable onClick={onBox}>
        {Array.from({ length: house.boxes }, (_, index) => (
          <ClosedBox
            key={index}
            position={[2.6 - index * 0.75, 0, 0.1 - index * 0.2]}
            turn={index}
          />
        ))}
      </Clickable>

      {parcels.map((itemId: string, index) => (
        <group key={`${itemId}-${index}`}>
          <ClosedBox
            position={[-3.3, 0, -0.4 + index * 0.8]}
            turn={index * 0.6}
            taped
          />
        </group>
      ))}

      <Cat
        petName={house.petName}
        lastReaction={house.lastReaction}
        hungry={hungry}
        bored={bored}
      />
    </Canvas>
  )
}

function Clickable({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) {
  const [over, setOver] = useState(false)
  return (
    <group
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
      onPointerOver={(event) => {
        event.stopPropagation()
        setOver(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setOver(false)
        document.body.style.cursor = 'auto'
      }}
      position={[0, over ? 0.06 : 0, 0]}
    >
      {children}
    </group>
  )
}

function Shell() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8.4, 6.4]} />
        <meshStandardMaterial color="#b9814f" />
      </mesh>
      {Array.from({ length: 11 }, (_, index) => (
        <mesh
          key={index}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.002, -2.9 + index * 0.58]}
        >
          <planeGeometry args={[8.4, 0.02]} />
          <meshStandardMaterial color="#96653b" />
        </mesh>
      ))}
      <mesh position={[0, 1.9, -3.2]} receiveShadow>
        <boxGeometry args={[8.4, 3.8, 0.12]} />
        <meshStandardMaterial color={WALL} />
      </mesh>
      <mesh position={[-4.2, 1.9, 0]} receiveShadow>
        <boxGeometry args={[0.12, 3.8, 6.4]} />
        <meshStandardMaterial color={WALL_SIDE} />
      </mesh>
      <mesh position={[0, 0.12, -3.1]}>
        <boxGeometry args={[8.4, 0.24, 0.08]} />
        <meshStandardMaterial color="#e6ecea" />
      </mesh>
      <mesh position={[-4.1, 0.12, 0]}>
        <boxGeometry args={[0.08, 0.24, 6.4]} />
        <meshStandardMaterial color="#e6ecea" />
      </mesh>
      {/* Window */}
      <group position={[1.5, 2.2, -3.1]}>
        <mesh>
          <boxGeometry args={[2.1, 1.7, 0.1]} />
          <meshStandardMaterial color="#e6ecea" />
        </mesh>
        <mesh position={[0, 0, 0.06]}>
          <planeGeometry args={[1.86, 1.46]} />
          <meshBasicMaterial color="#ffc978" />
        </mesh>
        <mesh position={[0.45, -0.2, 0.065]}>
          <circleGeometry args={[0.28, 32]} />
          <meshBasicMaterial color="#fff0c9" />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <boxGeometry args={[0.07, 1.5, 0.05]} />
          <meshStandardMaterial color="#e6ecea" />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <boxGeometry args={[1.9, 0.07, 0.05]} />
          <meshStandardMaterial color="#e6ecea" />
        </mesh>
      </group>
      {/* Rug */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-0.2, 0.012, 0.9]}
        receiveShadow
      >
        <circleGeometry args={[1.75, 48]} />
        <meshStandardMaterial color="#d9a93a" />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-0.2, 0.016, 0.9]}
        receiveShadow
      >
        <ringGeometry args={[1.35, 1.5, 48]} />
        <meshStandardMaterial color="#f4e3b2" />
      </mesh>
    </group>
  )
}

function Sofa() {
  const fabric = <meshStandardMaterial color="#a8483f" />
  return (
    <group position={[-2, 0, -2.3]}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.7, 0.5, 1.1]} />
        {fabric}
      </mesh>
      <mesh position={[0, 0.95, -0.42]} castShadow receiveShadow>
        <boxGeometry args={[2.7, 0.9, 0.3]} />
        {fabric}
      </mesh>
      {[-1.4, 1.4].map((x) => (
        <mesh key={x} position={[x, 0.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.28, 0.75, 1.15]} />
          {fabric}
        </mesh>
      ))}
      {/* Evidence of a cat */}
      {[0, 0.07, 0.14].map((x) => (
        <mesh key={x} position={[1.33 + x, 0.6, 0.581]} rotation={[0, 0, 0.12]}>
          <planeGeometry args={[0.02, 0.42]} />
          <meshStandardMaterial color="#e8c9b8" />
        </mesh>
      ))}
    </group>
  )
}

function Plant() {
  return (
    <group position={[0.1, 0, -2.6]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.2, 0.5, 20]} />
        <meshStandardMaterial color="#e6ecea" />
      </mesh>
      {Array.from({ length: 7 }, (_, index) => {
        const angle = (index / 7) * Math.PI * 2
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 0.2, 0.95, Math.sin(angle) * 0.2]}
            rotation={[Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5]}
            scale={[0.12, 0.5, 0.05]}
            castShadow
          >
            <sphereGeometry args={[1, 12, 12]} />
            <meshStandardMaterial color="#4f8f4a" />
          </mesh>
        )
      })}
    </group>
  )
}

function ClosedBox({
  position,
  turn,
  taped = false,
}: {
  position: [number, number, number]
  turn: number
  taped?: boolean
}) {
  return (
    <group position={position} rotation={[0, turn * 0.5 + 0.2, 0]}>
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 0.48, 0.5]} />
        <meshStandardMaterial color={CARDBOARD} />
      </mesh>
      <mesh position={[0, 0.485, 0]}>
        <boxGeometry args={[0.63, 0.012, taped ? 0.1 : 0.02]} />
        <meshStandardMaterial color={taped ? '#e9dcc0' : CARDBOARD_DARK} />
      </mesh>
    </group>
  )
}
