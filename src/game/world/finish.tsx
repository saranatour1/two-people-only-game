import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DepthTexture,
  HalfFloatType,
  Matrix4,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
} from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

/** Frames slower than this, a second and a half long, mean a slow computer. */
const SLOW_FRAME = 1 / 32
const PATIENCE = 45

/**
 * The soft darkness where things touch. It costs a second look at the whole
 * room each frame, so a slow computer plays without it.
 */
export function Finish() {
  const [fast, setFast] = useState(true)
  const slow = useRef(0)
  const setDpr = useThree((state) => state.setDpr)
  useFrame((_, delta) => {
    if (!fast) return
    slow.current = delta > SLOW_FRAME ? slow.current + 1 : 0
    if (slow.current < PATIENCE) return
    setDpr(1)
    setFast(false)
  })
  return fast ? <ContactShade /> : null
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`

/** How much of the space around each point is blocked, at half size. */
const shadeShader = () =>
  new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      depth: { value: null },
      lens: { value: new Matrix4() },
      unlens: { value: new Matrix4() },
      texel: { value: new Vector2() },
    },
    vertexShader,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D depth;
      uniform mat4 lens;
      uniform mat4 unlens;
      uniform vec2 texel;
      const float RADIUS = 0.5;
      const int SAMPLES = 14;
      vec3 place(vec2 uv) {
        vec4 at = unlens * vec4(vec3(uv, texture2D(depth, uv).r) * 2.0 - 1.0, 1.0);
        return at.xyz / at.w;
      }
      vec3 nearer(vec3 a, vec3 b) {
        return abs(a.z) < abs(b.z) ? a : b;
      }
      void main() {
        if (texture2D(depth, vUv).r >= 1.0) {
          gl_FragColor = vec4(1.0);
          return;
        }
        vec3 here = place(vUv);
        vec2 dx = vec2(texel.x, 0.0);
        vec2 dy = vec2(0.0, texel.y);
        vec3 right = nearer(place(vUv + dx) - here, here - place(vUv - dx));
        vec3 up = nearer(place(vUv + dy) - here, here - place(vUv - dy));
        vec3 normal = normalize(cross(right, up));
        // A 4 x 4 pattern of turns, which the blur afterwards averages away.
        vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
        float turn = mod(cell.x * 5.0 + cell.y * 9.0, 16.0) / 16.0;
        float reach = RADIUS * lens[1][1] * 0.5 / -here.z;
        float blocked = 0.0;
        for (int i = 0; i < SAMPLES; i++) {
          float share = (float(i) + turn + 0.2) / float(SAMPLES);
          float angle = (share * 5.0 + turn) * 6.2831853;
          vec2 step = vec2(cos(angle) * texel.x / texel.y, sin(angle));
          vec3 to = place(vUv + step * share * reach) - here;
          float far = dot(to, to);
          float fade = max(0.0, 1.0 - far / (RADIUS * RADIUS));
          blocked += fade * max(0.0, dot(to, normal) - 0.012) / sqrt(far + 0.0004);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - blocked * 2.2 / float(SAMPLES), 0.0, 1.0)), 1.0);
      }`,
  })

/** Lays the blurred shade over the picture, then develops it for the screen. */
const finishShader = () =>
  new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      picture: { value: null },
      shade: { value: null },
      texel: { value: new Vector2() },
    },
    vertexShader,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D picture;
      uniform sampler2D shade;
      uniform vec2 texel;
      void main() {
        float light = 0.0;
        for (int x = 0; x < 4; x++)
          for (int y = 0; y < 4; y++)
            light += texture2D(shade, vUv + (vec2(x, y) - 1.5) * texel).r;
        light /= 16.0;
        vec3 color = texture2D(picture, vUv).rgb;
        // Bounced light keeps the corners warm instead of black.
        gl_FragColor = vec4(color * mix(vec3(0.16, 0.12, 0.1), vec3(1.0), light), 1.0);
        #include <tonemapping_fragment>
        // A little more depth and colour than the tone curve leaves.
        float grey = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        gl_FragColor.rgb = max(vec3(0.0), mix(vec3(grey), gl_FragColor.rgb, 1.08));
        gl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(1.16)) * 1.04;
        #include <colorspace_fragment>
      }`,
  })

function ContactShade() {
  const { size, viewport } = useThree()
  const parts = useMemo(() => {
    const picture = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      samples: 4,
      depthTexture: new DepthTexture(1, 1),
    })
    return {
      picture,
      shade: new WebGLRenderTarget(1, 1, { depthBuffer: false }),
      shading: shadeShader(),
      finishing: finishShader(),
      quad: new FullScreenQuad(),
    }
  }, [])
  useEffect(() => {
    const width = Math.round(size.width * viewport.dpr)
    const height = Math.round(size.height * viewport.dpr)
    const { picture, shade, shading, finishing } = parts
    picture.setSize(width, height)
    shade.setSize(Math.ceil(width / 2), Math.ceil(height / 2))
    shading.uniforms.texel.value.set(1 / shade.width, 1 / shade.height)
    finishing.uniforms.texel.value.set(1 / shade.width, 1 / shade.height)
  }, [parts, size, viewport.dpr])
  useEffect(
    () => () => {
      parts.picture.depthTexture?.dispose()
      parts.picture.dispose()
      parts.shade.dispose()
      parts.shading.dispose()
      parts.finishing.dispose()
    },
    [parts],
  )
  // A priority above zero hands the drawing over to us.
  useFrame(({ gl, scene, camera }) => {
    const { picture, shade, shading, finishing, quad } = parts
    gl.setRenderTarget(picture)
    gl.render(scene, camera)
    shading.uniforms.depth.value = picture.depthTexture
    shading.uniforms.lens.value.copy(camera.projectionMatrix)
    shading.uniforms.unlens.value.copy(camera.projectionMatrixInverse)
    gl.setRenderTarget(shade)
    quad.material = shading
    quad.render(gl)
    finishing.uniforms.picture.value = picture.texture
    finishing.uniforms.shade.value = shade.texture
    gl.setRenderTarget(null)
    quad.material = finishing
    quad.render(gl)
  }, 1)
  return null
}
