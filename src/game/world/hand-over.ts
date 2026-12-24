import type {
  BufferAttribute,
  InterleavedBufferAttribute,
  Texture,
} from 'three'

type Numbers = BufferAttribute | InterleavedBufferAttribute

export function freeCopyOnceUploaded(numbers: Numbers) {
  if ('isInterleavedBufferAttribute' in numbers) return
  numbers.onUpload(() => {
    const emptyOfSameType = numbers.array.slice(0, 0)
    numbers.array = emptyOfSameType
  })
}

export function freeCompressedCopyOnceUploaded(texture: Texture) {
  texture.onUpdate = () => {
    for (const mipmap of texture.mipmaps)
      if ('data' in mipmap) Object.assign(mipmap, { data: new Uint8Array(0) })
  }
}
