import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  OctahedronGeometry,
  Points,
  ShaderMaterial,
} from 'three'
import type { Material, MeshStandardMaterial } from 'three'
import type { Vec } from '../../outdoors/builder'
import { night } from '../../outdoors/hour'

const bulbShape = new OctahedronGeometry(1, 0)
const tall = { value: 800 }
export const seenOn = (pixels: number) => void (tall.value = pixels)

const halo = new ShaderMaterial({
  uniforms: { night, tall },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  vertexShader: `
    uniform float tall;
    attribute float wide;
    varying float vNear;
    void main() {
      vec4 seen = modelViewMatrix * vec4( position, 1.0 );
      gl_Position = projectionMatrix * seen;
      gl_PointSize = clamp( tall * wide / - seen.z, 2.0, 90.0 );
      vNear = smoothstep( 260.0, 20.0, - seen.z );
    }`,
  fragmentShader: `
    uniform float night;
    varying float vNear;
    void main() {
      float far = length( gl_PointCoord - 0.5 ) * 2.0;
      float soft = pow( max( 0.0, 1.0 - far ), 2.2 );
      gl_FragColor = vec4( vec3( 1.0, 0.62, 0.26 ) * ( 0.45 + 0.55 * vNear ), soft * night );
    }`,
})

export function strung(
  list: ReadonlyArray<Vec>,
  material: Material,
  size = 0.12,
) {
  const mesh = new InstancedMesh(bulbShape, material, list.length)
  list.forEach(([x, y, z], i) =>
    mesh.setMatrixAt(
      i,
      new Matrix4().makeScale(size, size, size).setPosition(x, y, z),
    ),
  )
  mesh.computeBoundingSphere()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(list.flat(), 3))
  geometry.setAttribute(
    'wide',
    new Float32BufferAttribute(
      list.map(() => size * 9),
      1,
    ),
  )
  const halos = new Points(geometry, halo)
  halos.renderOrder = 15
  const group = new Group()
  group.add(mesh, halos)
  return group
}

export function floodlit(material: MeshStandardMaterial, much = 0.2) {
  const before = material.onBeforeCompile
  const name = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    const isDeclared = 'night' in shader.uniforms
    shader.uniforms.night = night
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${isDeclared ? '' : 'uniform float night;'}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.86, 0.68 ) * night * ${much.toFixed(2)};`,
      )
  }
  material.customProgramCacheKey = () => `${name}-heidepark-lit-${much}`
  return material
}
