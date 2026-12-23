import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BoxGeometry,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
} from 'three'
import type { Texture, WebGLRenderer } from 'three'
import { Blocks } from './blocks.ts'

const box = (x: number, z: number) => new BoxGeometry().translate(x, 0, z)

function drawn(blocks: Blocks, camera: PerspectiveCamera) {
  camera.updateMatrixWorld()
  blocks.onBeforeRender(
    null as unknown as WebGLRenderer,
    new Scene(),
    camera,
    blocks.geometry,
    blocks.material as MeshStandardMaterial,
    null!,
  )
  // What the renderer reads. An update of three may well rename these.
  const { _multiDrawStarts, _multiDrawCounts, _multiDrawCount } =
    blocks as unknown as Record<string, Int32Array> & {
      _multiDrawCount: number
    }
  assert.deepEqual(
    [..._multiDrawCounts.slice(0, _multiDrawCount)],
    Array<number>(_multiDrawCount).fill(36),
  )
  const bytes = blocks.geometry.index!.array.BYTES_PER_ELEMENT
  return [..._multiDrawStarts.slice(0, _multiDrawCount)].map(
    (start) => start / bytes / 36,
  )
}

test('draws what is in sight, the nearest first', () => {
  const material = new MeshStandardMaterial()
  const blocks = new Blocks([box(0, -40), box(0, 20), box(0, -10)], material)
  const camera = new PerspectiveCamera(50, 1, 0.1, 100)
  assert.deepEqual(drawn(blocks, camera), [2, 0])
  camera.rotation.y = Math.PI
  assert.deepEqual(drawn(blocks, camera), [1])
  camera.rotation.y = Math.PI / 2
  assert.deepEqual(drawn(blocks, camera), [])
})

test('sends the graphics card everything it reads', () => {
  const blocks = new Blocks([box(0, 0)], new MeshStandardMaterial())
  const { _indirectTexture, _matricesTexture } = blocks as unknown as Record<
    string,
    Texture
  >
  assert.ok(_indirectTexture.version > 0)
  assert.ok(_matricesTexture.version > 0)
})
