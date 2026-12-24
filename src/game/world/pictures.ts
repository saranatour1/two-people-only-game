import {
  ImageBitmapLoader,
  ImageLoader,
  Loader,
  RGFormat,
  Texture,
} from 'three'
import type {
  GLTFLoaderPlugin,
  GLTFParser,
} from 'three/examples/jsm/loaders/GLTFLoader.js'
import { compress } from './compress'
import type { Kind } from './compress'

const kindOf = (url: string): Kind =>
  /-(normal|arm)\b/.test(url)
    ? 'pair'
    : /\b(surfaces|shade)\b/.test(url)
      ? 'numbers'
      : 'colour'

/**
 * In place of the loader of three.js, for smaller pictures: compressed where
 * the graphics card can, and bumps always without their blue, which follows
 * from the other two.
 */
export class PictureLoader extends Loader<Texture> {
  isFlipped = true
  kind: Kind | null = null
  /** Unpacks them beside the page, for the many small ones inside models. */
  isBeside = false

  load(
    url: string,
    onLoad?: (texture: Texture) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ) {
    const loader = this.isBeside
      ? new ImageBitmapLoader(this.manager)
      : new ImageLoader(this.manager)
    loader.setCrossOrigin(this.crossOrigin)
    loader.setPath(this.path)
    const kind = this.kind ?? kindOf(url)
    const ready = async (picture: HTMLImageElement | ImageBitmap) => {
      const small = await compress(picture, kind, this.isFlipped)
      if (small) {
        if (picture instanceof ImageBitmap) picture.close()
        return small
      }
      const texture = new Texture(picture)
      texture.flipY = this.isFlipped
      if (kind === 'pair') texture.format = RGFormat
      texture.needsUpdate = true
      return texture
    }
    loader.load(
      url,
      (picture: HTMLImageElement | ImageBitmap) => {
        ready(picture).then(onLoad, onError)
      },
      onProgress,
      onError,
    )
  }
}

/** For the coats of the pets, which are painted the other way up. */
export class CoatLoader extends PictureLoader {
  isFlipped = false
}

/**
 * Loads the pictures inside a model in the same way. With this name it takes
 * the place of the one in three.js.
 */
export class PicturesInside implements GLTFLoaderPlugin {
  name = 'EXT_texture_webp'
  private parser: GLTFParser

  constructor(parser: GLTFParser) {
    this.parser = parser
  }

  loadTexture(index: number) {
    const { json, options } = this.parser
    const { source, extensions } = json.textures[index]
    const loader = new PictureLoader(options.manager)
    loader.isFlipped = false
    loader.kind = this.kindOf(index)
    // Some old browsers cannot, which three.js has found out by now.
    loader.isBeside = this.parser.textureLoader instanceof ImageBitmapLoader
    return this.parser.loadTextureImage(
      index,
      extensions?.EXT_texture_webp?.source ?? source,
      loader,
    )
  }

  private kindOf(index: number): Kind {
    type Slot = { index: number } | undefined
    const materials: Array<{
      normalTexture: Slot
      emissiveTexture: Slot
      pbrMetallicRoughness?: { baseColorTexture: Slot }
    }> = this.parser.json.materials ?? []
    if (materials.some(({ normalTexture }) => normalTexture?.index === index))
      return 'pair'
    return materials.some((material) =>
      [
        material.emissiveTexture,
        material.pbrMetallicRoughness?.baseColorTexture,
      ].some((slot) => slot?.index === index),
    )
      ? 'colour'
      : 'numbers'
  }
}
