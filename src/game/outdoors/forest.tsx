import { asset } from '~/assets'
import { useLoader } from '@react-three/fiber'
import {
  Box3,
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
  Sphere,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type {
  Material,
  Texture,
  WebGLProgramParametersWithUniforms,
} from 'three'
import { PictureLoader } from '../world/pictures'
import type { Town } from './town'
import { isWithin } from './places'
import { chance, once } from './town'
import { underSnow, WEATHER } from './snow'
import { CLUMPS_IN_CROWN, treeShape } from './trees'
import { bare } from './hour'

/** Trees closer than this are real shapes; the rest are pictures of them. */
export const nearTrees = { value: new Vector3(0, 0, 0) }

/** Trees are drawn in squares this wide, in metres, and only those in view. */
const TREE_SQUARE_M = 700
/** The highest that a tree and its picture reach. */
const TALLEST_TREE_M = 40

/** A card for each tree that turns to the camera. `trees` is as in `Town`. */
function cardsOf(trees: ReadonlyArray<number>) {
  const count = trees.length / 4
  const place = new Float32Array(count * 3)
  const kind = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const [x, z, size, species] = trees.slice(i * 4, i * 4 + 4)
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
  // Three would only look at the card itself, not at where it is put.
  const reach = new Box3()
  for (let i = 0; i < count; i++)
    reach.expandByPoint(new Vector3().fromArray(place, i * 3).setY(0))
  geometry.boundingSphere = reach
    .expandByScalar(TALLEST_TREE_M)
    .getBoundingSphere(new Sphere())
  return geometry
}

/** Every tree around the town: a picture from the side and one from above. */
function cards(town: Town, map: Texture) {
  const squares = new Map<string, Array<number>>()
  for (let i = 0; i < town.trees.length; i += 4) {
    const tree = town.trees.slice(i, i + 4)
    const square = `${Math.floor(tree[0] / 10 / TREE_SQUARE_M)}:${Math.floor(tree[1] / 10 / TREE_SQUARE_M)}`
    const list = squares.get(square)
    if (list) list.push(...tree)
    else squares.set(square, tree)
  }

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
    Object.assign(shader.uniforms, WEATHER)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float bare;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      // The left half of the sheet has leaves to lose. What stays is twigs.
      if ( bare > 0.5 && vMapUv.x < 0.5 ) {
        vec2 twig = floor( vMapUv * vec2( 420.0, 260.0 ) );
        float solid = fract( sin( dot( twig, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
        diffuseColor.a *= step( fract( vMapUv.y * 2.0 ) < 0.27 ? 0.0 : 0.52, solid );
        diffuseColor.rgb = vec3( 0.19, 0.155, 0.13 ) * ( 0.6 + solid * 0.6 );
      }
      diffuseColor.rgb *= mix( vec3( 1.05, 1.12, 0.92 ), vec3( 1.62, 1.5, 0.98 ), vTone );`,
      )
  }
  underSnow(material, '0.42')
  const depth = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking,
    map,
    alphaTest: 0.38,
  })
  depth.onBeforeCompile = patch
  return [...squares.values()].map((trees) => {
    const mesh = new Mesh(cardsOf(trees), material)
    mesh.customDepthMaterial = depth
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  })
}

/** Leafy trees you can walk up to get a trunk, limbs and leaves. */
const solid = (x: number, z: number, species: number) =>
  species === 0 && isWithin(x, z, 30)

/** Light falls through leaves, so both sides of a card are lit the same. */
const bothSides = (material: Material) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, WEATHER)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float bare;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb = mix( diffuseColor.rgb, dot( diffuseColor.rgb, vec3( 0.5 ) ) * vec3( 1.5, 0.95, 0.55 ), bare );`,
      )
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
const LEAVES = 900

/** Nearly all the leaves are gone in winter: the first few that are left. */
function shed(crown: InstancedMesh) {
  const drop = () =>
    crown.geometry.setDrawRange(
      0,
      bare.value > 0.5 ? CLUMPS_IN_CROWN * 6 : Infinity,
    )
  crown.onBeforeRender = crown.onBeforeShadow = drop
}

/** The nearest trees, chosen again whenever the player has moved a bit. */
export function nearForest(town: Town, twigs: Texture) {
  const spots: Array<readonly [number, number, number]> = []
  for (let i = 0; i < town.trees.length; i += 4) {
    const [x, z, size, species] = town.trees.slice(i, i + 4)
    if (solid(x / 10, z / 10, species)) spots.push([x / 10, z / 10, size / 10])
  }
  const bark = underSnow(
    new MeshStandardMaterial({ color: '#5d5044', roughness: 1 }),
    '0.8',
  )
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
    const { trunk, crown } = treeShape(index + 1, LEAVES)
    const wood = new InstancedMesh(trunk, bark, MOST)
    const green = new InstancedMesh(crown, leaves, MOST)
    green.customDepthMaterial = shadow
    shed(green)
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
  const sheet = useLoader(PictureLoader, asset('/soltau/trees.webp'))
  const far = once(town, 'cards', () => {
    sheet.colorSpace = SRGBColorSpace
    sheet.anisotropy = 4
    return cards(town, sheet)
  })
  return (
    <>
      {[...far, ...near.meshes].map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  )
}
