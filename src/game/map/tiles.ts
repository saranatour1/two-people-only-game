import type { Area, Size, View } from './view.ts'

export const TILE = 1024
export const COARSEST = 2

export type Tile = { level: number; column: number; row: number }

export const levelFor = (dotsPerPictureDot: number) =>
  dotsPerPictureDot > 0.55 ? 0 : dotsPerPictureDot > 0.27 ? 1 : COARSEST

export function tilesIn(
  view: View,
  area: Area,
  size: Size,
  level: number,
): Array<Tile> {
  const across = TILE * 2 ** level
  const last = {
    column: Math.min(view.left + size.width / view.zoom, area.width - 1),
    row: Math.min(view.top + size.height / view.zoom, area.height - 1),
  }
  const tiles: Array<Tile> = []
  for (let row = Math.floor(view.top / across); row * across <= last.row; row++)
    for (
      let column = Math.floor(view.left / across);
      column * across <= last.column;
      column++
    )
      tiles.push({ level, column, row })
  return tiles
}
