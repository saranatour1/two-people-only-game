import {
  BatchedMesh,
  Frustum,
  Matrix4,
  MeshDepthMaterial,
  Sphere,
  Vector3,
} from 'three'
import type { BufferGeometry, Camera, Material, Texture } from 'three'

/** What three itself keeps to know which parts to draw. */
type Batch = {
  _multiDrawStarts: Int32Array
  _multiDrawCounts: Int32Array
  _multiDrawCount: number
  _indirectTexture: Texture
}

const frustum = new Frustum()
const seen = new Matrix4()
const eye = new Vector3()

/** Shared, or the next thing to throw a shadow needs another program each time. */
const depth = new MeshDepthMaterial()

/**
 * Many large pieces of one material, all in world coordinates, drawn in one go.
 * Those out of sight are left out, for the picture and the shadows alike.
 */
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
    // Sent once, because nothing is drawn at all without it.
    const batch = this as unknown as Batch
    batch._indirectTexture.needsUpdate = true
    // Each piece is looked at by itself.
    this.frustumCulled = false
    this.matrixAutoUpdate = false
    if (!material.alphaTest) this.customDepthMaterial = depth
  }

  /**
   * Three's own version sends a texture to the graphics card for each camera,
   * to say where every piece stands. These all stand at zero.
   */
  private choose(camera: Camera) {
    frustum.setFromProjectionMatrix(
      seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    eye.setFromMatrixPosition(camera.matrixWorld)
    const chosen = this.parts.filter((part) => {
      part.away = part.bounds.distanceToPoint(eye)
      return frustum.intersectsSphere(part.bounds)
    })
    // The nearest hide the most.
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
