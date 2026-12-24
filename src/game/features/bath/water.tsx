import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { MathUtils, MeshStandardMaterial, Vector4 } from 'three'
import type { Mesh } from 'three'
import { TUB } from '../../world/levels'
import { leavesNow, washNow } from './pet'
import { WATER_HEIGHT_M } from './places'

/** How wide the water is, on either side of its middle, in metres. */
export const WATER_HALF_SIZE = { x: 0.63, z: 0.335 }
/** Rings you can see at once. */
const MAX_RINGS = 14
/** Seconds between two rings of something that wades around in it. */
const RING_EVERY_S = 0.4

/** Where each began, when, and how high it is. They go round from there. */
const rings = Array.from({ length: MAX_RINGS }, () => new Vector4(0, 0, -99, 0))
let next = 0
let time = 0

/** Something touches the water there, as hard as `strength`: 1 is a jump. */
export function ripple(x: number, z: number, strength: number) {
  rings[next++ % MAX_RINGS].set(x, z, time, strength)
}

export const isOverWater = (x: number, z: number) =>
  ((x - TUB.x) / WATER_HALF_SIZE.x) ** 2 +
    ((z - TUB.z) / WATER_HALF_SIZE.z) ** 2 <
  0.95

const HEAD = /* glsl */ `#include <common>
  uniform vec4 rings[${MAX_RINGS}];
  uniform float now;
  uniform float milk;
  varying vec2 place;
  /** Which way the water slopes there, and how steeply. */
  vec2 slopeAt(vec2 at) {
    vec2 slope = 0.022 * vec2(
      sin(at.x * 21.0 + now * 1.9) + sin(at.y * 34.0 - at.x * 9.0 + now * 2.6),
      sin(at.y * 27.0 - now * 1.6) + sin(at.x * 31.0 + at.y * 12.0 - now * 2.2)
    );
    for (int index = 0; index < ${MAX_RINGS}; index++) {
      vec4 ring = rings[index];
      float age = now - ring.z;
      if (age > 2.6) continue;
      vec2 from = at - ring.xy;
      float away = length(from) + 0.001;
      float off = away - age * 0.42;
      float high = ring.w * exp(-age * 1.9) * exp(-off * off * 420.0);
      slope += from / away * high * cos(off * 95.0);
    }
    return slope;
  }`

const makeWater = () => {
  const uniforms = {
    rings: { value: rings },
    now: { value: 0 },
    /** How much shampoo is in it, from 0 to 1. */
    milk: { value: 0 },
  }
  const material = new MeshStandardMaterial({
    color: '#9fc9cd',
    transparent: true,
    opacity: 0.5,
    roughness: 0.04,
    metalness: 0,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 place;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        place = (modelMatrix * vec4(transformed, 1.0)).xz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', HEAD)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 slope = slopeAt(place);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.94), milk * 0.75);
        // You see less of the bottom where it slopes, and through shampoo.
        diffuseColor.a = clamp(
          diffuseColor.a + length(slope) * 0.5 + milk * 0.35, 0.0, 0.94
        );`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `normal = normalize(
          (viewMatrix * vec4(normalize(vec3(-slope.x, 1.0, -slope.y)), 0.0)).xyz
        );`,
      )
  }
  return { material, uniforms }
}

/** Only while there is a bath, and warm, whatever the pet says. */
export function Water() {
  const water = useRef<Mesh>(null)
  const waded = useRef(0)
  const { material, uniforms } = useMemo(makeWater, [])
  useFrame(({ clock }, delta) => {
    if (!water.current) return
    const seconds = Math.min(delta, 0.1)
    time = clock.elapsedTime
    uniforms.now.value = time
    const wash = washNow()
    const goal = wash ? WATER_HEIGHT_M + (wash.out ? -0.05 : 0) : 0.06
    const { position } = water.current
    position.y = MathUtils.damp(position.y, goal, 1.6, seconds)
    water.current.visible = position.y > 0.09
    uniforms.milk.value = MathUtils.damp(
      uniforms.milk.value,
      // What has been washed off stays in there.
      wash ? Math.max(wash.foam / 100, wash.soaped ? 0.7 : 0) : 0,
      1.2,
      seconds,
    )
    if (!wash || wash.out) return
    // It treads from one leg to the other, and much more when it wants out.
    const strength = 0.1 + 0.35 * leavesNow()
    waded.current += seconds
    if (waded.current < RING_EVERY_S / (1 + strength * 4)) return
    waded.current = 0
    ripple(
      TUB.x + (Math.random() - 0.5) * 0.42,
      TUB.z + (Math.random() - 0.5) * 0.16,
      strength,
    )
  })
  return (
    <mesh
      ref={water}
      rotation-x={-Math.PI / 2}
      position-y={0.06}
      scale={[WATER_HALF_SIZE.x, WATER_HALF_SIZE.z, 1]}
      material={material}
      receiveShadow
    >
      <circleGeometry args={[1, 64]} />
    </mesh>
  )
}
