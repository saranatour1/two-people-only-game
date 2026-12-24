import { asset } from '~/assets'
import { useFrame, useLoader } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  Color,
  InstancedMesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector4,
} from 'three'
import type { Group, Texture } from 'three'
import { PictureLoader } from '../../world/pictures'
import { flow } from '../../outdoors/ground'
import { night } from '../../outdoors/hour'
import { underSnow } from '../../outdoors/snow'
import { Scatter } from '../../outdoors/streetlife'
import { carries } from '../../world/aboard'
import {
  GROUND,
  MAP_BOARD,
  NAME,
  SIGN,
  build,
  car,
  coaster,
  groundMask,
  mapPicture,
  sign,
  water,
} from './build'
import { rideTime } from './clock'
import { BOARD, GATE, LAMPS, MIDDLE, STATION, seededDice } from './layout'
import { roar } from './sounds'
import {
  CAR,
  CARS_PER_TRAIN,
  NOSE_TO_FIRST_ROW,
  ROW,
  frameAt,
  seatedAt,
  trainAt,
} from './track'
import type { Frame, TrainId } from './track'

/** All of it is placed around the middle of the park. See build.ts. */
export default function Park() {
  useEffect(() => carries((spot) => seatedAt(spot, rideTime())), [])
  useEffect(() => roar.stop, [])
  useFrame((_, delta) => roar.go(rideTime(), Math.min(delta, 0.1)))
  return (
    <>
      <group position={[MIDDLE.x, 0, MIDDLE.z]}>
        <Grounds />
        <Signs />
        <Train id={0} paint="#a8322d" />
        <Train id={1} paint="#2b5d6b" />
      </group>
      <Scatter name="street-lamp" spots={POSTS} />
    </>
  )
}

const POSTS = LAMPS.map(
  ({ x, z }) => [x, z, seededDice(x, z) * Math.PI * 2] as const,
)

/** A copy, because others use the same picture in their own way. */
function repeating(picture: Texture, isColour = false) {
  const copy = picture.clone()
  copy.wrapS = copy.wrapT = RepeatWrapping
  copy.anisotropy = 8
  if (isColour) copy.colorSpace = SRGBColorSpace
  return copy
}

const WHERE = {
  common: '#include <common>\nvarying vec2 vGround;',
  begin:
    '#include <begin_vertex>\nvGround = ( modelMatrix * vec4( position, 1.0 ) ).xz;',
}

/** Drawn once, because every visit would leave another one behind. */
let mask: Texture | undefined

/** Grass, gravel paths, paved squares, and what lies between the rails. */
function earth(scans: Record<string, Texture>) {
  const material = new MeshStandardMaterial({
    roughness: 1,
    transparent: true,
    depthWrite: false,
  })
  const uniforms = {
    mask: { value: (mask ??= groundMask()) },
    area: {
      value: new Vector4(GROUND.minX, GROUND.minZ, GROUND.wide, GROUND.deep),
    },
    ...Object.fromEntries(
      Object.entries(scans).map(([name, value]) => [name, { value }]),
    ),
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', WHERE.common)
      .replace('#include <begin_vertex>', WHERE.begin)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGround;
        uniform sampler2D mask;
        uniform vec4 area;
        ${Object.keys(scans)
          .map((name) => `uniform sampler2D ${name};`)
          .join('\n')}
        vec4 share;`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 onMask = ( vGround - area.xy ) / area.zw;
        vec3 kind = texture2D( mask, vec2( onMask.x, 1.0 - onMask.y ) ).rgb;
        float fine = dot( texture2D( grit, vGround / 1.1 ).rgb, vec3( 5.0 ) );
        float coarse = dot( texture2D( grit, vGround / 7.3 + 0.37 ).rgb, vec3( 5.0 ) );
        float wide2 = dot( texture2D( grit, vGround / 41.0 + 0.71 ).rgb, vec3( 5.0 ) );
        // Grass grows into the gravel, but not over the stones.
        float frays = ( fine - 0.9 ) * 0.4 + ( coarse - 0.9 ) * 0.4;
        float stones = smoothstep( 0.4, 0.6, kind.g );
        float gravel = smoothstep( 0.36, 0.64, kind.r + frays ) * ( 1.0 - stones );
        float ballast = smoothstep( 0.3, 0.7, kind.b + frays ) * ( 1.0 - stones ) * ( 1.0 - gravel );
        share = vec4( stones, gravel, ballast, 1.0 - stones - gravel - ballast );
        float speck = clamp( ( fine - 0.9 ) * 1.4 + ( coarse - 0.9 ) * 0.6 + 0.5, 0.0, 1.0 );
        float patchy = clamp( ( coarse - 0.9 ) * 0.9 + ( wide2 - 0.9 ) * 1.6 + 0.5, 0.0, 1.0 );
        vec3 look = share.x * texture2D( slabs, vGround / 2.5 ).rgb * vec3( 1.35, 1.2, 1.08 )
          + share.y * mix( vec3( 0.29, 0.21, 0.135 ), vec3( 0.62, 0.49, 0.34 ), speck )
          + share.z * mix( vec3( 0.13, 0.115, 0.1 ), vec3( 0.36, 0.32, 0.28 ), speck )
          + share.w * texture2D( turf, vGround / 2.4 ).rgb * mix( vec3( 0.42, 0.62, 0.24 ), vec3( 0.66, 0.78, 0.36 ), patchy );
        vec2 toEdge = min( onMask, 1.0 - onMask ) * area.zw;
        float cover = smoothstep( 0.0, 45.0, min( toEdge.x, toEdge.y ) );
        diffuseColor = vec4( look * ( 0.88 + patchy * 0.24 ), cover );`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 grain = share.x * texture2D( slabsBumps, vGround / 2.5 ).xyz
          + ( share.y + share.z ) * texture2D( bumps, vGround / 1.1 ).xyz
          + share.w * texture2D( blades, vGround / 2.4 ).xyz;
        grain = grain * 2.0 - 1.0;
        grain.z = sqrt( max( 0.0, 1.0 - dot( grain.xy, grain.xy ) ) );
        normal = normalize( ( viewMatrix * vec4( grain.x, grain.z, - grain.y, 0.0 ) ).xyz );`,
      )
  }
  material.customProgramCacheKey = () => 'heidepark-earth'
  return underSnow(material, 'dot( share, vec4( 0.42, 0.5, 0.75, 1.2 ) )', true)
}

/** The lakes, with ripples that go the same way as those of the Böhme. */
function lake(ripples: Texture) {
  const material = new MeshStandardMaterial({
    color: '#27403f',
    roughness: 0.07,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 1.4,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { ripples: { value: ripples }, flow })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', WHERE.common)
      .replace('#include <begin_vertex>', WHERE.begin)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGround;
        uniform sampler2D ripples;
        uniform float flow;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec2 a = texture2D( ripples, vGround * 0.11 + vec2( 0.0, flow * 0.02 ) ).xy - 0.5;
        vec2 b = texture2D( ripples, vGround * 0.23 - vec2( flow * 0.015, flow * 0.02 ) ).xy - 0.5;
        vec2 wave = ( a + b ) * 0.4;
        normal = normalize( ( viewMatrix * vec4( wave.x, 1.0, wave.y, 0.0 ) ).xyz );`,
      )
  }
  material.customProgramCacheKey = () => 'heidepark-lake'
  return material
}

const SCANS = [
  'oak',
  'brick',
  'plaster',
  'roof-tiles',
  'stone',
  'asphalt',
  'grass',
  'street-slabs',
] as const

function Grounds() {
  const pictures = useLoader(
    PictureLoader,
    SCANS.flatMap((name) => [
      asset(`/textures/${name}-color.webp`),
      asset(`/textures/${name}-normal.webp`),
    ]),
  )
  const built = useMemo(build, [])
  const ponds = useMemo(water, [])
  const { materials, ride, ties } = useMemo(() => {
    const scan = (name: (typeof SCANS)[number]) => {
      const at = SCANS.indexOf(name) * 2
      return {
        map: repeating(pictures[at], true),
        normalMap: repeating(pictures[at + 1]),
      }
    }
    const solid = (name: (typeof SCANS)[number], roughness: number) =>
      underSnow(
        new MeshStandardMaterial({
          ...scan(name),
          vertexColors: true,
          roughness,
        }),
      )
    const beam = () =>
      new MeshStandardMaterial({
        ...scan('oak'),
        roughness: 0.85,
        normalScale: new Vector2(0.6, 0.6),
      })
    const timber = beam()
    timber.color = new Color('#f0d2a2')
    const sleepers = beam()
    sleepers.color = new Color('#6b5747')
    const bulb = new MeshStandardMaterial({
      color: '#f6e7c4',
      emissive: '#ffb562',
    })
    const { map: grit, normalMap: bumps } = scan('asphalt')
    const { map: turf, normalMap: blades } = scan('grass')
    const { map: slabs, normalMap: slabsBumps } = scan('street-slabs')
    const materials = {
      wood: solid('oak', 0.85),
      brick: solid('brick', 0.9),
      plaster: solid('plaster', 0.95),
      tiles: solid('roof-tiles', 0.85),
      stone: solid('stone', 0.95),
      plain: underSnow(
        new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
      ),
      steel: new MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.35,
        metalness: 0.7,
      }),
      glass: new MeshStandardMaterial({
        color: '#3f4a4c',
        roughness: 0.12,
        emissive: '#ffb562',
        envMapIntensity: 1.3,
      }),
      earth: earth({ grit, bumps, turf, blades, slabs, slabsBumps }),
      lake: lake(bumps),
      bulb,
    }
    const ties = new InstancedMesh(
      built.unit,
      underSnow(sleepers, '0.7'),
      built.ties.length,
    )
    built.ties.forEach((at, index) => ties.setMatrixAt(index, at))
    ties.computeBoundingSphere()
    ties.receiveShadow = true
    return { materials, ties, ride: coaster(underSnow(timber, '0.8'), bulb) }
  }, [pictures, built])
  useFrame(() => {
    materials.bulb.emissiveIntensity = 0.1 + night.value * 3
    materials.glass.emissiveIntensity = night.value * 0.7
  })
  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[
          GROUND.minX + GROUND.wide / 2 - MIDDLE.x,
          0.004,
          GROUND.minZ + GROUND.deep / 2 - MIDDLE.z,
        ]}
        // Right after the pictures of the town and its surroundings.
        renderOrder={5}
        material={materials.earth}
        receiveShadow
      >
        <planeGeometry args={[GROUND.wide, GROUND.deep, 24, 16]} />
      </mesh>
      <mesh
        geometry={ponds}
        position={[0, 0.006, 0]}
        renderOrder={6}
        material={materials.lake}
        receiveShadow
      />
      {(['wood', 'brick', 'plaster', 'tiles', 'stone', 'plain'] as const).map(
        (name) => (
          <mesh
            key={name}
            geometry={built[name]}
            material={materials[name]}
            castShadow
            receiveShadow
          />
        ),
      )}
      <mesh geometry={built.glass} material={materials.glass} />
      <mesh
        geometry={ride.rails}
        material={materials.wood}
        castShadow
        receiveShadow
      />
      <mesh geometry={ride.steel} material={materials.steel} receiveShadow />
      <primitive object={ride.beams} />
      <primitive object={ride.bulbs} />
      <primitive object={ties} />
    </>
  )
}

function Signs() {
  const [name, big, map] = useMemo(
    () => [
      sign('Heide Park', '#7a3f73', SIGN.wide, SIGN.high),
      sign('Koloss', '#a8322d', NAME.wide, NAME.high),
      mapPicture(),
    ],
    [],
  )
  const gate = { x: GATE.x - MIDDLE.x, z: GATE.z - MIDDLE.z }
  const board = { x: BOARD.x - MIDDLE.x, z: BOARD.z - MIDDLE.z }
  return (
    <>
      <mesh position={[gate.x, SIGN.y, gate.z]} castShadow>
        <boxGeometry args={[0.1, SIGN.high, SIGN.wide]} />
        <meshStandardMaterial color="#6d5038" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[gate.x + side * 0.06, SIGN.y, gate.z]}
          rotation={[0, (side * Math.PI) / 2, 0]}
          receiveShadow
        >
          <planeGeometry args={[SIGN.wide, SIGN.high]} />
          <meshStandardMaterial map={name} roughness={0.6} />
        </mesh>
      ))}
      <mesh
        position={[
          STATION.x - STATION.w / 2 - 0.9 - MIDDLE.x,
          NAME.y,
          STATION.z - MIDDLE.z,
        ]}
        rotation={[0, -Math.PI / 2, 0]}
      >
        <boxGeometry args={[NAME.wide, NAME.high, 0.1]} />
        <meshStandardMaterial map={big} roughness={0.6} />
      </mesh>
      <mesh
        position={[board.x, MAP_BOARD.y, board.z]}
        rotation={[0, BOARD.turn, 0]}
        castShadow
      >
        <boxGeometry
          args={[MAP_BOARD.wide + 0.12, MAP_BOARD.high + 0.12, 0.1]}
        />
        <meshStandardMaterial color="#6d5038" />
      </mesh>
      <mesh
        position={[
          board.x + Math.sin(BOARD.turn) * 0.08,
          MAP_BOARD.y,
          board.z + Math.cos(BOARD.turn) * 0.08,
        ]}
        rotation={[0, BOARD.turn, 0]}
        receiveShadow
      >
        <planeGeometry args={[MAP_BOARD.wide, MAP_BOARD.high]} />
        <meshStandardMaterial map={map} roughness={0.6} />
      </mesh>
    </>
  )
}

function Train({ id, paint }: { id: TrainId; paint: string }) {
  const cars = useRef<Array<Group | null>>([])
  const [first, other, material] = useMemo(
    () => [
      car(paint, true),
      car(paint, false),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }),
    ],
    [paint],
  )
  const frame = useRef<Frame>(undefined)
  useFrame(() => {
    const { metres } = trainAt(id, rideTime())
    cars.current.forEach((group, index) => {
      if (!group) return
      const at = metres - NOSE_TO_FIRST_ROW - ROW / 2 - index * CAR
      frame.current = frameAt(at, frame.current)
      group.position
        .copy(frame.current.at)
        .sub({ x: MIDDLE.x, y: 0, z: MIDDLE.z })
      group.quaternion.copy(frame.current.turn)
    })
  })
  return Array.from({ length: CARS_PER_TRAIN }, (_, index) => (
    <group
      key={index}
      ref={(group) => {
        cars.current[index] = group
      }}
    >
      <mesh
        geometry={index ? other : first}
        material={material}
        castShadow
        receiveShadow
      />
    </group>
  ))
}
