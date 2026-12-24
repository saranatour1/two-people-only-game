import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { AnimationMixer, Color, MathUtils } from 'three'
import type { Group, Mesh, MeshStandardMaterial, Object3D } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { serverNow } from '../../clock'
import { castShadows, useModel } from '../../world/real'
import {
  SITTERS,
  STROLLS,
  SWIMMERS,
  afloat,
  glance,
  whereabouts,
} from './herds'
import type { Clip, Sitter, Species, Stroll, Swimmer } from './herds'

/** Each kind arrives on its own, so nobody waits for the slowest. */
export function Animals() {
  return (
    <>
      {STROLLS.map((stroll) => (
        <Suspense key={stroll.path[0].join()}>
          <Walking stroll={stroll} />
        </Suspense>
      ))}
      {SWIMMERS.map((bird) => (
        <Suspense key={bird.ahead + bird.species}>
          <Swimming bird={bird} />
        </Suspense>
      ))}
      {SITTERS.map((sitter) => (
        <Suspense key={`${sitter.x} ${sitter.z}`}>
          <Watching {...sitter} />
        </Suspense>
      ))}
    </>
  )
}

const seconds = () => serverNow() / 1000

/** How fast the animals walk in their own animation, in metres a second. */
const RECORDED_WALK_SPEEDS: Partial<Record<Species, number>> = {
  'red-deer': 2.6,
  'wild-boar': 1.3,
  alpaca: 1.6,
  'brown-bear': 1.8,
  otter: 0.62,
}

/** A coat of its own, so that no two look the same. */
function dyed(body: Object3D, coat: string) {
  const own: Array<MeshStandardMaterial> = []
  body.traverse((part) => {
    const mesh = part as Mesh
    if (!mesh.isMesh) return
    const material = (mesh.material as MeshStandardMaterial).clone()
    material.color.multiply(new Color(coat))
    mesh.material = material
    own.push(material)
  })
  return own
}

function Walking({ stroll }: { stroll: Stroll }) {
  const { species, size, coat } = stroll
  const { scene, animations } = useModel(`zoo/${species}`)
  const root = useRef<Group>(null)
  const { body, mixer, clips, materials } = useMemo(() => {
    const body = castShadows(clone(scene))
    body.traverse((part) => {
      // Its box is measured standing still, not walking.
      part.frustumCulled = false
    })
    const mixer = new AnimationMixer(body)
    const clips = animations.map((clip) => {
      const action = mixer.clipAction(clip).play()
      action.setEffectiveWeight(clip.name === 'Idle' ? 1 : 0)
      return { name: clip.name as Clip, action }
    })
    return { body, mixer, clips, materials: dyed(body, coat) }
  }, [scene, animations, coat])
  useEffect(
    () => () => {
      mixer.stopAllAction()
      materials.forEach((material) => material.dispose())
      body.traverse((part) => {
        if ('skeleton' in part)
          (
            part as unknown as { skeleton: { dispose: () => void } }
          ).skeleton.dispose()
      })
    },
    [body, mixer, materials],
  )
  const doing = useRef<Clip>('Idle')
  useFrame((_, delta) => {
    if (!root.current) return
    const { x, y, z, turn, speed, does } = whereabouts(stroll, seconds())
    root.current.position.set(x, y, z)
    root.current.rotation.y = turn
    const now: Clip = speed > 0.02 ? 'Walk' : does
    const step = Math.min(delta, 0.1)
    let total = 0
    for (const { name, action } of clips) {
      // From the beginning, because everything begins standing still.
      if (name === now && doing.current !== now && name !== 'Walk')
        action.time = 0
      const goal = name === now ? 1 : 0
      const weight = MathUtils.damp(action.weight, goal, 5, step)
      action.weight = weight < 0.001 ? 0 : weight
      total += action.weight
      if (name === 'Walk')
        action.timeScale = Math.max(
          0.3,
          speed / size / RECORDED_WALK_SPEEDS[species]!,
        )
    }
    for (const { action } of clips)
      action.setEffectiveWeight(action.weight / (total || 1))
    doing.current = now
    mixer.update(step)
  })
  return (
    <group ref={root}>
      <primitive object={body} scale={size} />
    </group>
  )
}

type Neck = {
  /** Between these heights the turn grows from nothing to all of it. */
  from: number
  to: number
  /** What it turns around, ahead of the middle, in metres. */
  ahead: number
}
const NECKS: Partial<Record<Species, Neck>> = {
  duck: { from: 0.24, to: 0.34, ahead: 0.14 },
  swan: { from: 0.62, to: 1.02, ahead: 0.32 },
  meerkat: { from: 0.215, to: 0.265, ahead: 0 },
  'snowy-owl': { from: 0.4, to: 0.46, ahead: 0 },
}

/** Models without bones. Their heads turn all the same: the shader bends them. */
function useStill(species: Species) {
  const { scene } = useModel(`zoo/${species}`)
  const made = useMemo(() => {
    const body = castShadows(scene.clone())
    const look = { value: 0 }
    // The file counts in steps of its own, which its mesh scales to metres.
    let [unit, lift] = [1, 0]
    body.traverse((part) => {
      if ((part as Mesh).isMesh) [unit, lift] = [part.scale.y, part.position.y]
    })
    const neck = NECKS[species]!
    const [from, to] = [neck.from, neck.to].map((high) => (high - lift) / unit)
    const ahead = neck.ahead / unit
    const materials = dyed(body, '#ffffff')
    for (const material of materials) {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.look = look
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float look;
            vec3 bent( vec3 at, float by, float ahead ) {
              float c = cos( by );
              float s = sin( by );
              at.z -= ahead;
              return vec3( at.x * c + at.z * s, at.y, at.z * c - at.x * s + ahead );
            }`,
          )
          .replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
            float by = look * smoothstep( ${from.toFixed(3)}, ${to.toFixed(3)}, position.y );
            objectNormal = bent( objectNormal, by, 0.0 );`,
          )
          .replace(
            '#include <begin_vertex>',
            `vec3 transformed = bent( position, by, ${ahead.toFixed(3)} );`,
          )
      }
      material.customProgramCacheKey = () => `tiergarten-${species}`
    }
    return { body, look, materials }
  }, [scene, species])
  useEffect(
    () => () => made.materials.forEach((material) => material.dispose()),
    [made],
  )
  return made
}

function Swimming({ bird }: { bird: Swimmer }) {
  const root = useRef<Group>(null)
  const { body, look } = useStill(bird.species)
  useFrame(() => {
    if (!root.current) return
    const now = seconds()
    const { x, z, turn } = afloat(bird, now)
    const bob = Math.sin(now * 1.7 + bird.ahead) * 0.008
    root.current.position.set(x, bob - bird.deep * bird.size, z)
    root.current.rotation.set(0, turn, bob * 2)
    look.value = glance(now, bird.ahead + 1.3, 0.5)
  })
  return (
    <group ref={root}>
      <primitive object={body} scale={bird.size} />
    </group>
  )
}

function Watching({ species, x, y, z, turn, size }: Sitter) {
  const { body, look } = useStill(species)
  useFrame(() => {
    // An owl looks behind itself without getting up.
    look.value = glance(
      seconds(),
      Math.abs(x + z) % 9,
      species === 'snowy-owl' ? 1.5 : 0.85,
    )
  })
  return (
    <group position={[x, y, z]} rotation={[0, turn, 0]}>
      <primitive object={body} scale={size} />
    </group>
  )
}
