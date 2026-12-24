import { asset } from '~/assets'
import { useLoader } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  BackSide,
  CanvasTexture,
  Color,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import type { Texture } from 'three'
import { PictureLoader } from '../../world/pictures'
import { Block, Floor, Rod } from '../../world/parts'

const SLEEPERS = Array.from({ length: 49 }, (_, index) => (index - 24) * 0.65)
/** How far each rail is from the middle of its track. */
const RAIL_FROM_MIDDLE_M = 0.75
/** Both pictures are of something darker. */
const BALLAST = new Color(3.9, 3.3, 2.7)
const LEAVES = new Color(1.7, 1.75, 1.3)
const FAR_TRACK = -4.6
const PLATFORM = { z: -9.2, deep: 3.4, high: 0.55 }

/** Trees behind the station: x, z, height, and which one of the pictures. */
const TREES = [
  [-17, -21, 6.6, 0],
  [-14.6, -25, 7.6, 2],
  [-12.2, -22, 7, 1],
  [-9.6, -26, 7.8, 0],
  [-7.4, -21, 5.6, 1],
  [-4.6, -25, 9, 3],
  [-2.2, -22, 6.2, 0],
  [0.6, -26, 7.4, 1],
  [3.2, -21, 5.8, 0],
  [5.8, -25, 8.6, 2],
  [8, -22, 6.4, 1],
  [10.8, -26, 7.6, 0],
  [13.4, -21, 6, 1],
  [16.4, -24, 7.4, 0],
] as const

/** A part of a photo, `across` and `down` times, or smaller than once. */
function piece(
  photo: Texture,
  [across, down]: [number, number],
  [x, y] = [0, 0],
) {
  const copy = photo.clone()
  copy.wrapS = copy.wrapT = RepeatWrapping
  copy.repeat.set(across, down)
  copy.offset.set(x, y)
  copy.anisotropy = 8
  copy.needsUpdate = true
  return copy
}

function nameplate() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 192
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#1c2f6b'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.fillStyle = '#ffffff'
  pen.font =
    '600 112px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillText('Soltau (Han)', 512, 102, 960)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function Track({ z }: { z: number }) {
  return (
    <group position={[0, 0, z]}>
      {SLEEPERS.map((x) => (
        <Block
          key={x}
          at={[x, 0.03, 0]}
          size={[0.24, 0.1, 2.5]}
          color="#6a5a4c"
          scan="oak"
        />
      ))}
      {[-RAIL_FROM_MIDDLE_M, RAIL_FROM_MIDDLE_M].map((side) => (
        <Block
          key={side}
          at={[0, 0.13, side]}
          size={[32, 0.12, 0.08]}
          color="#a39a92"
          metal={0.8}
          rough={0.35}
        />
      ))}
    </group>
  )
}

/** The station by day, seen from across the rails. */
export function Trackside({ z }: { z: number }) {
  const [sky, trees, grit, bumps, turf] = useLoader(PictureLoader, [
    asset('/soltau/sky.webp'),
    asset('/soltau/trees.webp'),
    asset('/textures/asphalt-color.webp'),
    asset('/textures/asphalt-normal.webp'),
    asset('/textures/grass-color.webp'),
  ])
  const maps = useMemo(() => {
    for (const photo of [sky, trees, grit, turf])
      photo.colorSpace = SRGBColorSpace
    return {
      sky: piece(sky, [1, 1], [0.3, 0]),
      trees: [0, 1, 2, 3].map((kind) =>
        piece(trees, [1 / 4, 1 / 2], [kind / 4, 1 / 2]),
      ),
      grit: piece(grit, [22, 6]),
      bumps: piece(bumps, [22, 6]),
      turf: piece(turf, [30, 10]),
      name: nameplate(),
    }
  }, [sky, trees, grit, bumps, turf])
  useEffect(
    () => () =>
      Object.values(maps)
        .flat()
        .forEach((map) => map.dispose()),
    [maps],
  )
  return (
    <>
      <mesh frustumCulled={false}>
        <sphereGeometry args={[50, 32, 16]} />
        <meshBasicMaterial map={maps.sky} side={BackSide} toneMapped={false} />
      </mesh>

      {/* Where the two of them stand, then stones, then the other platform. */}
      <Floor at={[0, 0.001, 4]} size={[34, 6]} scan="stone" color="#9a968c" />
      <Block
        at={[0, 0, 1.06]}
        size={[34, 0.06, 0.14]}
        color="#d8d5cb"
        round={0.006}
      />
      <mesh
        position={[0, -0.02, -3.3]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[34, 8.8]} />
        <meshStandardMaterial
          map={maps.grit}
          normalMap={maps.bumps}
          color={BALLAST}
          roughness={1}
        />
      </mesh>
      <Track z={z} />
      <Track z={FAR_TRACK} />

      <Block
        at={[0, PLATFORM.high / 2, PLATFORM.z]}
        size={[34, PLATFORM.high, PLATFORM.deep]}
        color="#a8a398"
        scan="stone"
        round={0.01}
      />
      <Block
        at={[0, PLATFORM.high + 0.004, PLATFORM.z + PLATFORM.deep / 2 - 0.5]}
        size={[34, 0.01, 0.12]}
        color="#eceae2"
        round={0.001}
      />
      <group position={[-3.4, PLATFORM.high, PLATFORM.z]}>
        {[-1.15, 1.15].map((x) => (
          <Rod
            key={x}
            at={[x, 1.2, 0]}
            radius={0.045}
            height={2.4}
            color="#5d6667"
            metal={0.5}
          />
        ))}
        <mesh position={[0, 2.1, 0.06]} castShadow>
          <boxGeometry args={[2.9, 0.54, 0.05]} />
          <meshStandardMaterial map={maps.name} roughness={0.5} />
        </mesh>
      </group>
      {[-9, 3.9].map((x) => (
        <group key={x} position={[x, PLATFORM.high, PLATFORM.z - 0.6]}>
          <Rod at={[0, 2, 0]} radius={0.05} height={4} color="#3c4245" />
          <Block
            at={[0, 4, 0.25]}
            size={[0.24, 0.08, 0.8]}
            color="#3c4245"
            round={0.02}
          />
        </group>
      ))}

      <mesh
        position={[0, 0.1, -20]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[70, 19]} />
        <meshStandardMaterial map={maps.turf} color="#a5bf7c" roughness={1} />
      </mesh>
      {/* The hedge along the road behind it. */}
      <Block
        at={[0, 0.75, -18.4]}
        size={[44, 1.3, 0.9]}
        color="#5a7a3e"
        scan="teddy"
        round={0.2}
      />
      {TREES.map(([x, far, high, kind]) => (
        <mesh key={x} position={[x, high / 2, far]}>
          <planeGeometry args={[high, high]} />
          <meshBasicMaterial
            map={maps.trees[kind]}
            color={LEAVES}
            alphaTest={0.4}
          />
        </mesh>
      ))}
    </>
  )
}
