import { useLoader } from '@react-three/fiber'
import {
  BufferAttribute,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Quaternion,
  RGBADepthPacking,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three'
import type {
  Material,
  Texture,
  WebGLProgramParametersWithUniforms,
} from 'three'
import type { Town } from './town'
import { LIMITS } from './places'
import { chance, once } from './town'
import { treeShape } from './trees'

/** Trees closer than this are real shapes; the rest are pictures of them. */
export const nearTrees = { value: new Vector3(0, 0, 0) }

/**
 * Every tree around the town as one draw call: a card that turns to the
 * camera, with a picture from the side and one from above.
 */
function cards(town: Town, map: Texture) {
  const count = town.trees.length / 4
  const place = new Float32Array(count * 3)
  const kind = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const [x, z, size, species] = town.trees.slice(i * 4, i * 4 + 4)
    const seed = chance(x, z, 1)
    const height = (species ? 15 : 10) * (size / 10)
    place.set([x / 10, height, z / 10], i * 3)
    kind.set(
      [
        species * 2 + (seed > 0.5 ? 1 : 0),
        chance(x, z, 2),
        solid(x / 10, z / 10, species) ? 1 : 0,
      ],
      i * 3,
    )
  }
  const geometry = new InstancedBufferGeometry()
  geometry.instanceCount = count
  geometry.setAttribute(
    'position',
    new BufferAttribute(
      new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]),
      3,
    ),
  )
  geometry.setAttribute(
    'normal',
    new BufferAttribute(
      new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
      3,
    ),
  )
  geometry.setAttribute(
    'uv',
    new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2),
  )
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.setAttribute('place', new InstancedBufferAttribute(place, 3))
  geometry.setAttribute('kind', new InstancedBufferAttribute(kind, 3))

  const patch = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.nearTrees = nearTrees
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 place;
        attribute vec3 kind;
        uniform vec3 nearTrees;
        varying float vTone;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        float above = step( 0.36, abs( viewMatrix[ 1 ][ 2 ] ) );
        vec2 onSheet = vec2( ( kind.x + uv.x ) / 4.0, ( uv.y + 1.0 - above ) / 2.0 );
        #ifdef USE_MAP
          vMapUv = onSheet;
        #endif
        vTone = kind.y;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 cardRight = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] );
        vec3 cardUp = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] );
        vec3 cardOut = vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] );
        vec3 objectNormal = normalize( cardRight * position.x * 0.7 + cardUp * position.y * 0.5 + cardOut * 0.6 + vec3( 0.0, 0.9, 0.0 ) );
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3( tangent.xyz );
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 rightway = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] );
        vec3 upway = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] );
        float grown = place.y * 0.56;
        if ( kind.z > 0.5 && distance( place.xz, nearTrees.xy ) < nearTrees.z ) grown = 0.0;
        vec3 transformed = vec3( place.x, place.y * 0.5, place.z )
          + ( rightway * position.x + upway * position.y ) * grown;`,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying float vTone;',
    )
  }
  const material = new MeshStandardMaterial({
    map,
    alphaTest: 0.38,
    roughness: 1,
  })
  material.onBeforeCompile = (shader) => {
    patch(shader)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      diffuseColor.rgb *= mix( vec3( 1.05, 1.12, 0.92 ), vec3( 1.62, 1.5, 0.98 ), vTone );`,
    )
  }
  const depth = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking,
    map,
    alphaTest: 0.38,
  })
  depth.onBeforeCompile = patch
  const mesh = new Mesh(geometry, material)
  mesh.customDepthMaterial = depth
  mesh.frustumCulled = false
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** Leafy trees you can walk up to get a trunk, limbs and leaves. */
const solid = (x: number, z: number, species: number) =>
  species === 0 &&
  x > LIMITS.minX - 30 &&
  x < LIMITS.maxX + 30 &&
  z > LIMITS.minZ - 30 &&
  z < LIMITS.maxZ + 30

/** Light falls through leaves, so both sides of a card are lit the same. */
const bothSides = (material: Material) => {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;',
    )
    // Leaves between the camera and the player thin out until they are gone.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      `#include <alphatest_fragment>
      float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      if ( length( vViewPosition ) < 5.6 + grain * 2.0 ) discard;`,
    )
  }
  return material
}

const SHAPES = 2
const MOST = 70

/** The nearest trees, chosen again whenever the player has moved a bit. */
export function nearForest(town: Town, twigs: Texture) {
  const spots: Array<readonly [number, number, number]> = []
  for (let i = 0; i < town.trees.length; i += 4) {
    const [x, z, size, species] = town.trees.slice(i, i + 4)
    if (solid(x / 10, z / 10, species)) spots.push([x / 10, z / 10, size / 10])
  }
  const bark = new MeshStandardMaterial({ color: '#5d5044', roughness: 1 })
  const leaves = bothSides(
    new MeshStandardMaterial({
      roughness: 1,
      map: twigs,
      alphaTest: 0.42,
      side: DoubleSide,
      vertexColors: true,
      color: new Color(1.5, 1.45, 1.05),
    }),
  )
  leaves.shadowSide = DoubleSide
  const shadow = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking,
    map: twigs,
    alphaTest: 0.42,
    side: DoubleSide,
  })
  const kinds = Array.from({ length: SHAPES }, (_, index) => {
    const { trunk, crown } = treeShape(index + 1, 900)
    const wood = new InstancedMesh(trunk, bark, MOST)
    const green = new InstancedMesh(crown, leaves, MOST)
    green.customDepthMaterial = shadow
    for (const mesh of [wood, green]) {
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
      mesh.count = 0
    }
    return { wood, green }
  })
  const matrix = new Matrix4()
  const turn = new Quaternion()
  const up = new Vector3(0, 1, 0)
  return {
    spots,
    meshes: kinds.flatMap(({ wood, green }) => [wood, green]),
    /** Plants the trees around a point and hides their pictures. */
    around(x: number, z: number) {
      const close = spots
        .map((spot) => ({
          spot,
          away: Math.hypot(spot[0] - x, spot[1] - z),
        }))
        .filter(({ away }) => away < 60)
        .sort((a, b) => a.away - b.away)
      const last = close[Math.min(close.length, MOST) - 1]
      nearTrees.value.set(x, z, last ? last.away + 0.01 : 0)
      const counts = kinds.map(() => 0)
      close.slice(0, MOST).forEach(({ spot: [tx, tz, size] }) => {
        // The same choice as the picture makes, so a tree keeps its shape.
        const kind =
          chance(Math.round(tx * 10), Math.round(tz * 10), 1) > 0.5 ? 1 : 0
        matrix.compose(
          new Vector3(tx, 0, tz),
          turn.setFromAxisAngle(up, chance(tx, tz, 5) * 6.28),
          new Vector3(size, size, size),
        )
        const at = counts[kind]++
        kinds[kind].wood.setMatrixAt(at, matrix)
        kinds[kind].green.setMatrixAt(at, matrix)
      })
      kinds.forEach(({ wood, green }, index) => {
        for (const mesh of [wood, green]) {
          mesh.count = counts[index]
          mesh.instanceMatrix.needsUpdate = true
        }
      })
    },
  }
}
export type NearForest = ReturnType<typeof nearForest>

export function Forest({ town, near }: { town: Town; near: NearForest }) {
  const sheet = useLoader(TextureLoader, '/soltau/trees.webp')
  const far = once(town, 'cards', () => {
    sheet.colorSpace = SRGBColorSpace
    sheet.anisotropy = 4
    return cards(town, sheet)
  })
  return (
    <>
      <primitive object={far} />
      {near.meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  )
}
