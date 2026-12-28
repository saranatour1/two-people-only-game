import { asset } from '~/assets'
import { useLoader } from '@react-three/fiber'
import { RepeatWrapping, SRGBColorSpace } from 'three'
import type { Texture } from 'three'
import { PictureLoader } from '../world/pictures'
import { spots, weathered, windowGlass } from './materials'

const SCANNED = ['brick', 'plaster', 'roof-tiles', 'oak'] as const
const PICTURES = SCANNED.flatMap((name) =>
  ['color', 'normal', 'arm'].map((kind) =>
    asset(`/textures/${name}-${kind}.webp`),
  ),
)

const scan = (texture: Texture, colour = false) => {
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  if (colour) texture.colorSpace = SRGBColorSpace
  return texture
}

function make(maps: ReadonlyArray<Texture>) {
  const grain = spots()
  const surface = (
    kind: Parameters<typeof weathered>[0],
    first: number,
    light: number,
  ) =>
    weathered(kind, grain, {
      light,
      scans: [
        scan(maps[first], true),
        scan(maps[first + 1]),
        scan(maps[first + 2]),
      ],
    })
  return {
    grain,
    brick: surface('brick', 0, 1.65),
    plaster: surface('plaster', 3, 1.05),
    roof: surface('roof', 6, 1.2),
    wood: surface('wood', 9, 1.1),
    trim: weathered('trim', grain, {}),
    glass: windowGlass(grain),
  }
}

let made: ReturnType<typeof make> | undefined
export function useSurfaces() {
  const maps = useLoader(PictureLoader, PICTURES)
  return (made ??= make(maps))
}
