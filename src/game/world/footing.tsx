import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  CanvasTexture,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
} from 'three'
import type { Object3D } from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

/**
 * The soft darkness under furniture and people, without which they seem to
 * float. Unlike `Finish` it costs next to nothing, so every computer has it.
 */

/** Whatever walks brings its own shade: `userData={WALKS}`. */
export const WALKS = { walks: true }

/**
 * Just above the thickest rug, which is 0.024 metres. At the same height the
 * rug would hide the shade.
 */
const SHADE_HEIGHT_M = 0.027
/** Things this high above the floor no longer darken it. */
const DARKENS_FLOOR_BELOW_M = 0.55
/** Seconds between two looks. Furniture seldom moves. */
const LOOKS_EVERY_S = 0.8
/** Metres to one dot of the picture. */
const METRES_PER_DOT = 0.02

const passes = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`

/** How close whatever stands there is to the floor, seen from below. */
const closeness = () =>
  new ShaderMaterial({
    side: DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying float high;
      void main() {
        vec4 at = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        at = modelMatrix * at;
        high = at.y;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      varying float high;
      void main() {
        // The inside of something: it goes right through the floor.
        float close = gl_FrontFacing
          ? max(0.0, 1.0 - high / ${DARKENS_FLOOR_BELOW_M.toFixed(2)})
          : 1.0;
        gl_FragColor = vec4(vec3(close * close), 1.0);
      }`,
  })

const blurring = () =>
  new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { picture: { value: null }, step: { value: new Vector2() } },
    vertexShader: passes,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D picture;
      uniform vec2 step;
      void main() {
        float sum = 0.0;
        float all = 0.0;
        for (int i = -7; i <= 7; i++) {
          float share = float(i) / 3.5;
          float weight = exp(-0.5 * share * share);
          sum += weight * texture2D(picture, vUv + step * float(i)).r;
          all += weight;
        }
        gl_FragColor = vec4(vec3(sum / all), 1.0);
      }`,
  })

export type Ground = { x: number; z: number; w: number; d: number }

/** Darkens the floor of a place around everything that stands on it. */
export function Footing({ place, x, z, w, d }: Ground & { place: string }) {
  const parts = useMemo(() => {
    const size = [
      Math.round(w / METRES_PER_DOT),
      Math.round(d / METRES_PER_DOT),
    ] as const
    const camera = new OrthographicCamera(
      -w / 2,
      w / 2,
      d / 2,
      -d / 2,
      0,
      DARKENS_FLOOR_BELOW_M,
    )
    // On its back, with its feet towards you.
    camera.up.set(0, 0, 1)
    camera.position.set(x, SHADE_HEIGHT_M + 0.004, z)
    camera.lookAt(x, 1, z)
    camera.updateMatrixWorld()
    const near = new WebGLRenderTarget(...size)
    const wide = new WebGLRenderTarget(size[0] >> 2, size[1] >> 2, {
      depthBuffer: false,
    })
    return {
      camera,
      near,
      wide,
      spare: new WebGLRenderTarget(...size, { depthBuffer: false }),
      seen: closeness(),
      blur: blurring(),
      quad: new FullScreenQuad(),
      shade: new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          near: { value: near.texture },
          wide: { value: wide.texture },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            // Seen from below, near and far have changed places.
            vUv = vec2(uv.x, 1.0 - uv.y);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform sampler2D near;
          uniform sampler2D wide;
          void main() {
            float close = texture2D(near, vUv).r;
            float dark = close * 0.5 + texture2D(wide, vUv).r * 0.6;
            // Lamps shine through furniture, so right under it, such as under
            // the bed, it has to be darker than around it.
            float under = smoothstep(0.12, 0.5, close);
            dark = min(mix(0.62, 0.86, under), dark + 0.32 * under);
            gl_FragColor = vec4(vec3(0.05, 0.03, 0.02), dark);
          }`,
      }),
    }
  }, [x, z, w, d])
  useEffect(
    () => () => {
      for (const target of [parts.near, parts.wide, parts.spare])
        target.dispose()
      for (const material of [parts.seen, parts.blur, parts.shade])
        material.dispose()
      parts.quad.dispose()
    },
    [parts],
  )
  const wait = useRef(0)
  const clear = useRef(new Color())
  // Two floors can be of the same size, with other things on them.
  useEffect(() => {
    wait.current = 0
  }, [place])
  useFrame(({ gl, scene }, delta) => {
    wait.current -= delta
    if (wait.current > 0) return
    wait.current = LOOKS_EVERY_S
    const { camera, near, wide, spare, seen, blur, quad } = parts
    const hidden: Array<Object3D> = []
    scene.traverseVisible((part) => {
      if (part.userData.walks || part.userData.footing) hidden.push(part)
    })
    for (const part of hidden) part.visible = false
    const { background, overrideMaterial } = scene
    const { autoUpdate, needsUpdate } = gl.shadowMap
    const target = gl.getRenderTarget()
    gl.getClearColor(clear.current)
    const alpha = gl.getClearAlpha()
    scene.background = null
    scene.overrideMaterial = seen
    // Or the shadows would be drawn now, without anybody who walks.
    gl.shadowMap.autoUpdate = gl.shadowMap.needsUpdate = false
    gl.setClearColor(0x000000, 1)
    gl.setRenderTarget(near)
    gl.render(scene, camera)
    scene.background = background
    scene.overrideMaterial = overrideMaterial
    Object.assign(gl.shadowMap, { autoUpdate, needsUpdate })
    for (const part of hidden) part.visible = true

    const smear = (
      from: WebGLRenderTarget,
      to: WebGLRenderTarget,
      right: number,
      down: number,
    ) => {
      blur.uniforms.picture.value = from.texture
      blur.uniforms.step.value.set(right / w, down / d)
      gl.setRenderTarget(to)
      quad.material = blur
      quad.render(gl)
    }
    smear(near, spare, 0.016, 0)
    smear(spare, near, 0, 0.016)
    smear(near, wide, 0.05, 0)
    smear(wide, spare, 0, 0.05)
    smear(spare, wide, 0.02, 0.02)
    gl.setRenderTarget(target)
    gl.setClearColor(clear.current, alpha)
  })
  return (
    <mesh
      position={[x, SHADE_HEIGHT_M, z]}
      rotation={[-Math.PI / 2, 0, 0]}
      // Before everything else that you can see through.
      renderOrder={-1}
      userData={{ footing: true }}
      material={parts.shade}
    >
      <planeGeometry args={[w, d]} />
    </mesh>
  )
}

let soft: { shape: PlaneGeometry; picture: CanvasTexture } | null = null
/** A dark spot that fades to nothing, the same one for everybody. */
function spot() {
  if (soft) return soft
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, dark] of [
    [0, 1],
    [0.3, 0.86],
    [0.55, 0.45],
    [0.8, 0.12],
    [1, 0],
  ])
    fade.addColorStop(at, `rgba(12, 8, 5, ${dark})`)
  pen.fillStyle = fade
  pen.fillRect(0, 0, 128, 128)
  soft = {
    shape: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    picture: new CanvasTexture(canvas),
  }
  return soft
}

/**
 * The shade that somebody casts on the floor right under them. It belongs in
 * their group. `lie` keeps it on the floor and lightens it as they leave it.
 */
export function makeShade(width: number, length = width) {
  const { shape, picture } = spot()
  const material = new MeshBasicMaterial({
    map: picture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  const mesh = new Mesh(shape, material)
  mesh.scale.set(width, 1, length)
  mesh.renderOrder = -1
  return {
    mesh,
    /** `high` is how far their group is above the floor, `off` their feet. */
    lie(high: number, off = 0) {
      mesh.position.y = SHADE_HEIGHT_M + 0.001 - high
      const share = Math.max(0, 1 - Math.max(0, high + off) / 0.5)
      material.opacity = 0.62 * share * share
      mesh.visible = share > 0
    },
    dispose: () => material.dispose(),
  }
}
