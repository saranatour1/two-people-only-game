import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

function draw(
  width: number,
  height: number,
  paint: (pen: CanvasRenderingContext2D, random: () => number) => void,
  repeat: [number, number] = [1, 1],
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  // The same seed every time, so both players see the same wood grain.
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  paint(canvas.getContext('2d')!, random)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(...repeat)
  texture.anisotropy = 8
  return texture
}

let tiles: CanvasTexture | undefined
/** Pale square tiles, as in every German supermarket. Two by two to a metre. */
export const shopTiles = () =>
  (tiles ??= draw(512, 512, (pen, random) => {
    pen.fillStyle = '#aaa294'
    pen.fillRect(0, 0, 512, 512)
    for (const x of [0, 256])
      for (const y of [0, 256]) {
        const light = 214 + random() * 12
        pen.fillStyle = `rgb(${light}, ${light - 7}, ${light - 24})`
        pen.fillRect(x + 3, y + 3, 250, 250)
        for (let speck = 0; speck < 260; speck++) {
          pen.fillStyle = `rgba(110, 95, 70, ${random() * 0.13})`
          const size = 2 + random() * 7
          pen.fillRect(
            x + 4 + random() * 240,
            y + 4 + random() * 240,
            size,
            size,
          )
        }
      }
  }))

const signs = new Map<string, CanvasTexture>()
/** A small printed sign: name plates, bin labels, house numbers. */
export function sign(text: string, ink = '#222222', paper = '#f3efe4') {
  const key = `${text}|${ink}|${paper}`
  let texture = signs.get(key)
  if (!texture) {
    texture = draw(512, 128, (pen) => {
      pen.fillStyle = paper
      pen.fillRect(0, 0, 512, 128)
      pen.fillStyle = ink
      pen.font =
        '600 72px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      pen.fillText(text, 256, 68, 480)
    })
    signs.set(key, texture)
  }
  return texture
}
