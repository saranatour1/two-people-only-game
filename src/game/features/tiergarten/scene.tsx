import { asset } from '~/assets'
import { useFrame, useLoader } from '@react-three/fiber'
import { Suspense, useMemo, useRef, useState } from 'react'
import {
  CanvasTexture,
  Color,
  DoubleSide,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector4,
} from 'three'
import type { Texture } from 'three'
import { PictureLoader } from '../../world/pictures'
import { ANIMALS } from '../../../../convex/lib/tiergarten'
import { underSnow } from '../../outdoors/snow'
import { Scatter } from '../../outdoors/streetlife'
import { walker } from '../../world/walker'
import { Animals } from './animals'
import { ARCH, build, groundMask } from './build'
import { AREA, CENTRE, GATE, PENS } from './places'

/** Animals cost time to draw, so they only come out when somebody is near. */
const ANIMALS_APPEAR_WITHIN_M = 95
const VANISH = 110

export default function Tiergarten() {
  const [near, setNear] = useState(false)
  const wait = useRef(0)
  useFrame((_, delta) => {
    wait.current -= delta
    if (wait.current > 0) return
    wait.current = 0.4
    const away = Math.hypot(walker.x - CENTRE.x, walker.z - CENTRE.z)
    setNear((was) => away < (was ? VANISH : ANIMALS_APPEAR_WITHIN_M))
  })
  return (
    <>
      <Suspense>
        <Grounds />
        <Boards />
      </Suspense>
      {near && <Animals />}
    </>
  )
}

/** A copy, because others use the same picture in their own way. */
function repeating(picture: Texture, colour = false) {
  const copy = picture.clone()
  copy.wrapS = copy.wrapT = RepeatWrapping
  copy.anisotropy = 8
  if (colour) copy.colorSpace = SRGBColorSpace
  return copy
}

/** Drawn once, because every visit would leave another one behind. */
let mask: Texture | undefined

/** Gravel, mud and sand, drawn over the grass that is there already. */
function earth(grit: Texture, bumps: Texture) {
  const material = new MeshStandardMaterial({
    roughness: 1,
    transparent: true,
    depthWrite: false,
  })
  const uniforms = {
    mask: { value: (mask ??= groundMask()) },
    grit: { value: grit },
    bumps: { value: bumps },
    area: {
      value: new Vector4(
        AREA.minX,
        AREA.minZ,
        AREA.maxX - AREA.minX,
        AREA.maxZ - AREA.minZ,
      ),
    },
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGround = ( modelMatrix * vec4( position, 1.0 ) ).xz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGround;
        uniform sampler2D mask;
        uniform sampler2D grit;
        uniform sampler2D bumps;
        uniform vec4 area;`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 onMask = ( vGround - area.xy ) / area.zw;
        vec3 kind = texture2D( mask, vec2( onMask.x, 1.0 - onMask.y ) ).rgb;
        float fine = dot( texture2D( grit, vGround / 1.1 ).rgb, vec3( 5.0 ) );
        float coarse = dot( texture2D( grit, vGround / 6.3 + 0.37 ).rgb, vec3( 5.0 ) );
        float speck = clamp( ( fine - 0.9 ) * 1.5 + ( coarse - 0.9 ) * 0.7 + 0.5, 0.0, 1.0 );
        float much = kind.r + kind.g + kind.b;
        // Grass keeps the hollows, so the edge frays.
        float cover = smoothstep( 0.32, 0.68, much + ( fine - 0.9 ) * 0.5 + ( coarse - 0.9 ) * 0.45 );
        if ( cover < 0.01 ) discard;
        vec3 share = kind / max( much, 0.001 );
        vec3 look = share.r * mix( vec3( 0.2, 0.135, 0.075 ), vec3( 0.66, 0.5, 0.31 ), speck )
          + share.g * mix( vec3( 0.04, 0.022, 0.01 ), vec3( 0.13, 0.08, 0.042 ), speck )
          + share.b * mix( vec3( 0.36, 0.26, 0.15 ), vec3( 0.52, 0.4, 0.25 ), speck );
        diffuseColor = vec4( look, cover * mix( 1.0, 0.9, share.g ) );`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 grain = texture2D( bumps, vGround / 1.1 ).xyz * 2.0 - 1.0;
        grain.z = sqrt( max( 0.0, 1.0 - dot( grain.xy, grain.xy ) ) );
        grain.xy *= 0.7 + share.r * 1.1;
        normal = normalize( ( viewMatrix * vec4( grain.x, grain.z, - grain.y, 0.0 ) ).xyz );`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        // Wet where the boars roll in it.
        'float roughnessFactor = 1.0 - share.g * smoothstep( 0.8, 1.2, much ) * 0.3;',
      )
  }
  material.customProgramCacheKey = () => 'tiergarten-earth'
  return underSnow(material, '0.5', true)
}

function Grounds() {
  const [oak, grain, grit, bumps, turf, blades] = useLoader(PictureLoader, [
    asset('/textures/oak-color.webp'),
    asset('/textures/oak-normal.webp'),
    asset('/textures/asphalt-color.webp'),
    asset('/textures/asphalt-normal.webp'),
    asset('/textures/grass-color.webp'),
    asset('/textures/grass-normal.webp'),
  ])
  const built = useMemo(build, [])
  const materials = useMemo(() => {
    const gritty = {
      map: repeating(grit, true),
      normalMap: repeating(bumps),
      roughness: 1,
    }
    const all = {
      wood: new MeshStandardMaterial({
        vertexColors: true,
        map: repeating(oak, true),
        normalMap: repeating(grain),
        roughness: 0.85,
      }),
      metal: new MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.5,
        metalness: 0.4,
      }),
      glass: new MeshStandardMaterial({
        color: '#dcebe6',
        transparent: true,
        opacity: 0.12,
        roughness: 0.05,
        side: DoubleSide,
        depthWrite: false,
        envMapIntensity: 1.6,
      }),
      stone: new MeshStandardMaterial({
        ...gritty,
        vertexColors: true,
        color: new Color(6.4, 5.9, 5.1),
        normalScale: new Vector2(1.4, 1.4),
      }),
      boulder: new MeshStandardMaterial({
        ...gritty,
        color: new Color(3.7, 3.5, 3.1),
        normalScale: new Vector2(1.6, 1.6),
      }),
      sand: new MeshStandardMaterial({
        ...gritty,
        color: new Color(7.4, 5.6, 3.5),
        normalScale: new Vector2(0.6, 0.6),
      }),
      turf: new MeshStandardMaterial({
        map: repeating(turf, true),
        normalMap: repeating(blades),
        color: new Color(0.52, 0.7, 0.3),
        roughness: 1,
      }),
      green: new MeshStandardMaterial({
        vertexColors: true,
        side: DoubleSide,
        roughness: 0.9,
      }),
      earth: earth(repeating(grit, true), repeating(bumps)),
    }
    const { glass: _glass, ...solid } = all
    for (const material of Object.values(solid)) underSnow(material)
    return all
  }, [oak, grain, grit, bumps, turf, blades])
  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[
          (AREA.minX + AREA.maxX) / 2,
          0.004,
          (AREA.minZ + AREA.maxZ) / 2,
        ]}
        // Right after the streets and the water.
        renderOrder={5}
        material={materials.earth}
        receiveShadow
      >
        <planeGeometry
          args={[AREA.maxX - AREA.minX, AREA.maxZ - AREA.minZ, 6, 6]}
        />
      </mesh>
      {(['wood', 'metal', 'stone'] as const).map((name) => (
        <mesh
          key={name}
          geometry={built[name]}
          material={materials[name]}
          castShadow
          receiveShadow
        />
      ))}
      <mesh geometry={built.glass} material={materials.glass} renderOrder={7} />
      <mesh geometry={built.green} material={materials.green} receiveShadow />
      <mesh geometry={built.island} material={materials.turf} receiveShadow />
      <mesh geometry={built.hill} material={materials.sand} receiveShadow />
      {built.boulders.map((stone) => (
        <mesh
          key={stone.uuid}
          geometry={stone}
          material={materials.boulder}
          castShadow
          receiveShadow
        />
      ))}
      <Scatter name="street-lamp" spots={built.lamps} />
    </>
  )
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
function painted(
  width: number,
  height: number,
  draw: (pen: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')!
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  draw(pen)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** The name over the gate, and who lives behind which fence. */
function Boards() {
  const boards = useMemo(
    () => ({
      arch: painted(1024, 205, (pen) => {
        pen.fillStyle = '#20402f'
        pen.fillRect(0, 0, 1024, 205)
        pen.strokeStyle = '#d9c48f'
        pen.lineWidth = 6
        pen.strokeRect(14, 14, 996, 177)
        pen.fillStyle = '#f3e7c4'
        pen.font = `700 122px ${FONT}`
        pen.fillText('Tiergarten', 512, 108)
      }),
      names: PENS.map(({ id }) =>
        painted(512, 256, (pen) => {
          const { german, name } = ANIMALS[id]
          pen.fillStyle = '#20402f'
          pen.fillRect(0, 0, 512, 256)
          pen.fillStyle = '#f3e7c4'
          pen.font = `700 68px ${FONT}`
          pen.fillText(german, 256, 102, 470)
          pen.fillStyle = '#c9d3bd'
          pen.font = `500 40px ${FONT}`
          pen.fillText(name, 256, 180, 470)
        }),
      ),
    }),
    [],
  )
  return (
    <>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[
            GATE.x + side * 0.05,
            ARCH.low + ARCH.high / 2 - 0.02,
            GATE.z,
          ]}
          rotation={[0, (side * Math.PI) / 2, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[ARCH.wide, ARCH.high, 0.06]} />
          <meshStandardMaterial map={boards.arch} roughness={0.6} />
        </mesh>
      ))}
      {PENS.map(({ id, sign: { x, z, turn } }, index) => (
        <mesh
          key={id}
          position={[
            x + Math.sin(turn) * 0.062,
            1.26,
            z + Math.cos(turn) * 0.062,
          ]}
          rotation={[0, turn, 0]}
          receiveShadow
        >
          <planeGeometry args={[0.98, 0.49]} />
          <meshStandardMaterial map={boards.names[index]} roughness={0.6} />
        </mesh>
      ))}
    </>
  )
}
