import type { Tile } from './tiles.ts'

const urls = import.meta.glob<string>('../../assets/map/**/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})
const PICTURES_KEPT = 40
const TRY_AGAIN_AFTER_MS = 3_000

type Picture = { bitmap: ImageBitmap | null; usedAt: number }

export function tileShelf(onArrive: () => void) {
  const pictures = new Map<string, Picture>()
  let uses = 0
  let isClosed = false

  const load = async (path: string, picture: Picture) => {
    try {
      const response = await fetch(urls[`../../assets/map/${path}.webp`])
      if (!response.ok) throw new Error('A part of the map did not load.')
      const bitmap = await createImageBitmap(await response.blob())
      if (isClosed) return bitmap.close()
      picture.bitmap = bitmap
      onArrive()
    } catch {
      setTimeout(() => {
        pictures.delete(path)
        if (!isClosed) onArrive()
      }, TRY_AGAIN_AFTER_MS)
    }
  }

  return {
    take(look: string, { level, column, row }: Tile) {
      const path = `${look}/${level}/${column}-${row}`
      let picture = pictures.get(path)
      if (!picture) {
        picture = { bitmap: null, usedAt: 0 }
        pictures.set(path, picture)
        void load(path, picture)
      }
      picture.usedAt = ++uses
      return picture.bitmap
    },
    tidy(usedBefore: number) {
      const old = [...pictures]
        .filter(([, { bitmap, usedAt }]) => bitmap && usedAt <= usedBefore)
        .sort(([, one], [, two]) => one.usedAt - two.usedAt)
      for (const [path, { bitmap }] of old.slice(
        0,
        Math.max(0, pictures.size - PICTURES_KEPT),
      )) {
        bitmap?.close()
        pictures.delete(path)
      }
    },
    uses: () => uses,
    close() {
      isClosed = true
      for (const { bitmap } of pictures.values()) bitmap?.close()
      pictures.clear()
    },
  }
}
export type TileShelf = ReturnType<typeof tileShelf>
