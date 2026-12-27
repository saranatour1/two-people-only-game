import type { Weather } from '../../../convex/lib/weather.ts'
import type { TileShelf } from './shelf.ts'
import { COARSEST, TILE, levelFor, tilesIn } from './tiles.ts'
import { inView } from './view.ts'
import type { Area, Size, Spot, View } from './view.ts'

type Pen = CanvasRenderingContext2D
type Season = 'snow' | 'bare' | 'green'

export const seasonOf = ({ cold, bare }: Weather): Season =>
  cold ? 'snow' : bare ? 'bare' : 'green'

const EVENING_TINT = [60, 52, 34] as const
const MOST_TINT = 0.8
const DUSK_CONTRAST = 76

function cover(pen: Pen, how: GlobalCompositeOperation, color: string) {
  pen.globalCompositeOperation = how
  pen.fillStyle = color
  pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height)
  pen.globalCompositeOperation = 'source-over'
}

export function paintTown(
  pen: Pen,
  shelf: TileShelf,
  area: Area,
  view: View,
  size: Size,
  dotsPerPixel: number,
  season: Season,
  dark: number,
): boolean {
  const scale = view.zoom * dotsPerPixel
  const finest = levelFor(scale)
  const before = shelf.uses()

  const layer = (time: 'day' | 'night', alpha: number) => {
    const look = `${area.name}-${season}-${time}`
    const levels = finest === COARSEST ? [finest] : [COARSEST, finest]
    let isWhole = true
    pen.globalAlpha = alpha
    for (const level of levels) {
      const across = 2 ** level
      for (const tile of tilesIn(view, area, size, level)) {
        const bitmap = shelf.take(look, tile)
        if (!bitmap) {
          if (level === COARSEST) isWhole = false
          continue
        }
        const left = tile.column * TILE * across - view.left
        const top = tile.row * TILE * across - view.top
        const x = Math.round(left * scale)
        const y = Math.round(top * scale)
        pen.drawImage(
          bitmap,
          x,
          y,
          Math.round((left + bitmap.width * across) * scale) - x,
          Math.round((top + bitmap.height * across) * scale) - y,
        )
      }
    }
    pen.globalAlpha = 1
    return isWhole
  }

  pen.setTransform(1, 0, 0, 1, 0, 0)
  pen.imageSmoothingQuality = 'high'
  let isWhole = true
  if (dark < 1) {
    isWhole = layer('day', 1)
    const tint = Math.min(MOST_TINT, dark * 2)
    if (tint > 0) {
      const [red, green, blue] = EVENING_TINT.map((less) => 255 - less * tint)
      cover(pen, 'multiply', `rgb(${red} ${green} ${blue})`)
    }
  }
  if (dark > 0) isWhole = layer('night', dark) && isWhole
  const dusk = Math.min(dark, 1 - dark)
  if (dusk > 0) {
    const grey = Math.round(255 - dusk * DUSK_CONTRAST)
    cover(pen, 'color-burn', `rgb(${grey} ${grey} ${grey})`)
  }
  shelf.tidy(before)
  return isWhole
}

const INK = '#2a1e20'
const PAPER = '#fff8e8'
const RED = '#cf3527'

export function paintWay(
  pen: Pen,
  way: ReadonlyArray<Spot>,
  view: View,
  dotsPerPixel: number,
) {
  if (way.length < 2) return
  pen.setTransform(dotsPerPixel, 0, 0, dotsPerPixel, 0, 0)
  pen.lineJoin = 'round'
  pen.lineCap = 'round'
  const line = new Path2D()
  for (const spot of way) {
    const { x, y } = inView(view, spot)
    line.lineTo(x, y)
  }
  for (const [color, width] of [
    [INK, 9],
    [PAPER, 6.5],
    [RED, 3.5],
  ] as const) {
    pen.strokeStyle = color
    pen.lineWidth = width
    pen.stroke(line)
  }
  const { x, y } = inView(view, way[way.length - 1])
  for (const [color, radius] of [
    [INK, 9],
    [PAPER, 6.5],
    [RED, 4],
  ] as const) {
    pen.beginPath()
    pen.arc(x, y, radius, 0, Math.PI * 2)
    pen.fillStyle = color
    pen.fill()
  }
}
