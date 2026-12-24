import {
  BatchedMesh,
  Frustum,
  Matrix4,
  MeshDepthMaterial,
  Sphere,
  Vector3,
} from 'three'
import type { BufferGeometry, Camera, Material, Texture } from 'three'

type Batch = {
  _multiDrawStarts: Int32Array
  _multiDrawCounts: Int32Array
  _multiDrawCount: number
  _indirectTexture: Texture
}

const frustum = new Frustum()
const seen = new Matrix4()
const eye = new Vector3()

const depth = new MeshDepthMaterial()

export class Blocks extends BatchedMesh {
  private readonly parts: Array<{
    start: number
    count: number
    bounds: Sphere
    away: number
  }>

  constructor(pieces: ReadonlyArray<BufferGeometry>, material: Material) {
    const total = (count: (piece: BufferGeometry) => number) =>
      pieces.reduce((sum, piece) => sum + count(piece), 0)
    super(
      pieces.length,
      total((piece) => piece.attributes.position.count),
      total((piece) => piece.index!.count),
      material,
    )
    const ids = pieces.map((piece) => {
      const id = this.addGeometry(piece)
      this.addInstance(id)
      return id
    })
    const { BYTES_PER_ELEMENT: bytes } = this.geometry.index!.array
    this.parts = ids.map((id) => {
      const { start, count } = this.getGeometryRangeAt(id)!
      const bounds = this.getBoundingSphereAt(id, new Sphere())!
      return { start: start * bytes, count, bounds, away: 0 }
    })
    const batch = this as unknown as Batch
    batch._indirectTexture.needsUpdate = true
    this.frustumCulled = false
    this.matrixAutoUpdate = false
    if (!material.alphaTest) this.customDepthMaterial = depth
  }

  private choose(camera: Camera) {
    frustum.setFromProjectionMatrix(
      seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    eye.setFromMatrixPosition(camera.matrixWorld)
    const chosen = this.parts.filter((part) => {
      part.away = part.bounds.distanceToPoint(eye)
      return frustum.intersectsSphere(part.bounds)
    })
    chosen.sort((one, two) => one.away - two.away)
    const batch = this as unknown as Batch
    chosen.forEach(({ start, count }, at) => {
      batch._multiDrawStarts[at] = start
      batch._multiDrawCounts[at] = count
    })
    batch._multiDrawCount = chosen.length
  }

  override onBeforeRender: BatchedMesh['onBeforeRender'] = (_, __, camera) =>
    this.choose(camera)

  override onBeforeShadow: BatchedMesh['onBeforeShadow'] = (
    _,
    __,
    ___,
    shadowCamera,
  ) => this.choose(shadowCamera)
}
