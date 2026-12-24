import { asset } from '~/assets'
import { useLoader } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { RepeatWrapping, SRGBColorSpace } from 'three'
import { PictureLoader } from './pictures'
import { Cloth } from './cloth'
import { Block, Floor, Rod } from './parts'
import { Outside } from './window'

const PLASTER = '#d9d6c6'
const GREEN = '#8fa08a'
const IRON = '#3c4245'
const STEEL = '#aeb4b5'
const BARS = Array.from({ length: 22 }, (_, index) => -2.31 + index * 0.22)
/** The door is the part of the bars with a frame of its own. */
const DOOR = { left: 0.55, right: 1.43 }

/** A cell in the police station: two bunks, a window too high to look out of. */
export function Jail() {
  return (
    <group>
      <Floor at={[0, 0, 0]} size={[4.84, 3.84]} scan="stone" color="#a9a79c" />
      <Block at={[0, -0.215, 0]} size={[4.96, 0.24, 4]} color="#6f6d64" />

      {/* Paint that can be hosed down to shoulder height, plaster above. */}
      <Wall at={[0, -1.98]} length={4.96} window />
      <group rotation={[0, Math.PI / 2, 0]}>
        <Wall at={[-0.02, -2.48]} length={3.9} />
      </group>

      <Window />
      <Bunk at={[1.3, -1.45]} turn={-Math.PI / 2} seed={3} />
      <Bunk at={[-1.95, -0.8]} turn={0} seed={7} />
      <Washroom />
      <Front />

      {/* Days, counted by someone with more patience. */}
      {[0, 1].map((group) => (
        <group key={group} position={[-2.39, 1.5, 0.72 + group * 0.3]}>
          {[0, 1, 2, 3].map((line) => (
            <Block
              key={line}
              at={[0, 0, line * 0.05]}
              size={[0.004, 0.13, 0.008]}
              color="#7b776a"
              round={0.001}
            />
          ))}
          <group rotation={[1.1, 0, 0]} position={[0, 0, 0.075]}>
            <Block
              at={[0, 0, 0]}
              size={[0.005, 0.22, 0.008]}
              color="#7b776a"
              round={0.001}
            />
          </group>
        </group>
      ))}

      <Rod
        at={[0.2, 2.5, -1.84]}
        radius={0.12}
        height={0.09}
        rotation={[Math.PI / 2, 0, 0]}
        color="#fff3dc"
        glow={1}
      />
      <pointLight
        position={[0.2, 2.35, -1.3]}
        color="#ffe2b4"
        intensity={7}
        distance={7}
      />
    </group>
  )
}

function Wall({
  at: [x, z],
  length,
  window = false,
}: {
  at: [number, number]
  length: number
  window?: boolean
}) {
  return (
    <group position={[x, 0, z]}>
      <Block
        at={[0, 0.65, 0]}
        size={[length, 1.3, 0.16]}
        color={GREEN}
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[0, 1.31, 0.085]}
        size={[length, 0.025, 0.012]}
        color="#4d6259"
        round={0.004}
      />
      {window ? (
        <>
          <Block
            at={[0, 1.54, 0]}
            size={[length, 0.48, 0.16]}
            color={PLASTER}
            scan="plaster"
            round={0.004}
          />
          {/* Either side of the window. */}
          {[-1.79, 1.16].map((side) => (
            <Block
              key={side}
              at={[side, 2.1, 0]}
              size={[side < 0 ? 1.38 : 2.64, 0.64, 0.16]}
              color={PLASTER}
              scan="plaster"
              round={0.004}
            />
          ))}
          <Block
            at={[0, 2.56, 0]}
            size={[length, 0.28, 0.16]}
            color={PLASTER}
            scan="plaster"
            round={0.004}
          />
        </>
      ) : (
        <Block
          at={[0, 2, 0]}
          size={[length, 1.4, 0.16]}
          color={PLASTER}
          scan="plaster"
          round={0.004}
        />
      )}
    </group>
  )
}

/** Too high for the street: all there is to see is a bit of sky. */
function Window() {
  const photo = useLoader(PictureLoader, asset('/soltau/sky.webp'))
  const sky = useMemo(() => {
    const piece = photo.clone()
    piece.colorSpace = SRGBColorSpace
    piece.wrapS = RepeatWrapping
    piece.repeat.set(0.16, 0.22)
    piece.offset.set(0.3, 0.6)
    piece.needsUpdate = true
    return piece
  }, [photo])
  useEffect(() => () => sky.dispose(), [sky])
  return (
    <group position={[-0.63, 2.1, -1.98]}>
      <mesh position={[0, 0, -0.09]}>
        <planeGeometry args={[0.96, 0.66]} />
        <Outside map={sky} />
      </mesh>
      {[-0.36, -0.18, 0, 0.18, 0.36].map((x) => (
        <Rod
          key={x}
          at={[x, 0, 0.02]}
          radius={0.013}
          height={0.66}
          color={IRON}
          metal={0.7}
          rough={0.45}
          sides={10}
        />
      ))}
      <Block
        at={[0, -0.33, 0.06]}
        size={[1.0, 0.03, 0.2]}
        color="#c8c5b8"
        round={0.006}
      />
    </group>
  )
}

function Bunk({
  at: [x, z],
  turn,
  seed,
}: {
  at: [number, number]
  /** The way the feet point. */
  turn: number
  seed: number
}) {
  return (
    <group position={[x, 0, z]} rotation={[0, turn, 0]}>
      <Block
        at={[0, 0.36, 0]}
        size={[0.8, 0.05, 2]}
        color="#5d6667"
        metal={0.5}
        rough={0.5}
        round={0.01}
      />
      {[-0.36, 0.36].map((side) =>
        [-0.94, 0.94].map((end) => (
          <Rod
            key={`${side}${end}`}
            at={[side, 0.18, end]}
            radius={0.022}
            height={0.36}
            color="#5d6667"
            metal={0.5}
            rough={0.5}
            sides={10}
          />
        )),
      )}
      <Cloth
        at={[0, 0.45, 0]}
        size={[0.74, 0.14, 1.92]}
        color="#8d99a0"
        seed={seed}
        creases={0.006}
      />
      <Cloth
        at={[0, 0.54, -0.74]}
        size={[0.5, 0.13, 0.32]}
        color="#e9e6da"
        seed={seed + 1}
        tilt={0.12}
      />
      {/* A grey blanket, folded the way they ask you to. */}
      <Cloth
        at={[0, 0.54, 0.78]}
        size={[0.6, 0.12, 0.3]}
        color="#6b6a63"
        seed={seed + 2}
        creases={0.008}
      />
    </group>
  )
}

/** One piece of steel: a basin on top, a toilet in front. */
function Washroom() {
  return (
    <group position={[-2.12, 0, 1.15]}>
      <Block
        at={[-0.12, 0.45, 0]}
        size={[0.28, 0.9, 0.5]}
        color={STEEL}
        metal={0.85}
        rough={0.38}
        round={0.03}
      />
      <Rod
        at={[-0.1, 0.885, 0]}
        radius={0.105}
        top={0.12}
        height={0.05}
        color="#6d7475"
        metal={0.8}
        rough={0.4}
      />
      <Rod
        at={[-0.21, 0.97, 0]}
        radius={0.011}
        height={0.14}
        color={STEEL}
        metal={0.9}
        rough={0.25}
        sides={12}
      />
      <Rod
        at={[-0.16, 1.035, 0]}
        radius={0.01}
        height={0.11}
        rotation={[0, 0, Math.PI / 2]}
        color={STEEL}
        metal={0.9}
        rough={0.25}
        sides={12}
      />
      <Rod
        at={[0.14, 0.19, 0]}
        radius={0.12}
        top={0.18}
        height={0.38}
        color={STEEL}
        metal={0.85}
        rough={0.38}
      />
      <Rod
        at={[0.14, 0.385, 0]}
        radius={0.19}
        height={0.022}
        color="#7f8687"
        metal={0.8}
        rough={0.4}
      />
      <Rod
        at={[0.14, 0.392, 0]}
        radius={0.12}
        height={0.024}
        color="#2d3233"
        rough={0.3}
      />
      <Rod
        at={[0.1, 0.62, 0.34]}
        radius={0.055}
        height={0.1}
        rotation={[Math.PI / 2, 0, 0]}
        color="#f1eee6"
      />
    </group>
  )
}

/** Bars between you and the camera, low enough to look over from above. */
function Front() {
  const rail = (y: number, from: number, to: number) => (
    <Block
      key={`${y}${from}`}
      at={[(from + to) / 2, y, 1.9]}
      size={[to - from, 0.06, 0.05]}
      color={IRON}
      metal={0.6}
      rough={0.5}
      round={0.008}
    />
  )
  return (
    <group>
      {BARS.map((x) => (
        <Rod
          key={x}
          at={[x, 1.05, 1.9]}
          radius={0.014}
          height={2.1}
          color={IRON}
          metal={0.6}
          rough={0.5}
          sides={8}
        />
      ))}
      {rail(2.1, -2.4, 2.4)}
      {rail(0.08, -2.4, 2.4)}
      {rail(1.05, -2.4, DOOR.left)}
      {rail(1.05, DOOR.right, 2.4)}
      {[DOOR.left, DOOR.right].map((x) => (
        <Block
          key={x}
          at={[x, 1.06, 1.9]}
          size={[0.05, 2.1, 0.06]}
          color={IRON}
          metal={0.6}
          rough={0.5}
          round={0.008}
        />
      ))}
      <Block
        at={[DOOR.right - 0.09, 1.02, 1.92]}
        size={[0.15, 0.24, 0.07]}
        color="#8f8a78"
        metal={0.7}
        rough={0.4}
      />
      <Rod
        at={[DOOR.right - 0.09, 1.0, 1.96]}
        radius={0.014}
        height={0.02}
        rotation={[Math.PI / 2, 0, 0]}
        color="#17191a"
        sides={12}
      />
    </group>
  )
}
