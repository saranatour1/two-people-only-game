import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

/** Everything here is drawn in code, so the game downloads no pictures. */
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

function once<T>(make: () => T) {
  let made: T | undefined
  return () => (made ??= make())
}

export const planks = once(() =>
  draw(
    1024,
    1024,
    (pen, random) => {
      const rows = 8
      const height = 1024 / rows
      for (let row = 0; row < rows; row++) {
        const offset = random() * 512
        for (let part = -1; part < 3; part++) {
          const light = 47 + random() * 9
          const x = offset + part * 512
          pen.fillStyle = `hsl(${28 + random() * 4} 40% ${light}%)`
          pen.fillRect(x, row * height, 512, height)
          for (let line = 0; line < 26; line++) {
            pen.strokeStyle = `hsl(26 42% ${light - 8}% / ${0.12 + random() * 0.2})`
            const y = row * height + random() * height
            pen.beginPath()
            pen.moveTo(x, y)
            pen.bezierCurveTo(
              x + 170,
              y + random() * 10 - 5,
              x + 340,
              y + random() * 10 - 5,
              x + 512,
              y,
            )
            pen.stroke()
          }
          pen.fillStyle = 'hsl(24 40% 26% / 0.75)'
          pen.fillRect(x, row * height, 2, height)
        }
        pen.fillStyle = 'hsl(24 40% 26% / 0.75)'
        pen.fillRect(0, row * height, 1024, 2.5)
      }
    },
    [5.4, 6.6],
  ),
)

/** Woodchip wallpaper, painted white in half the flats in Germany. */
export const woodchip = once(() =>
  draw(
    512,
    512,
    (pen, random) => {
      pen.fillStyle = '#808080'
      pen.fillRect(0, 0, 512, 512)
      for (let chip = 0; chip < 900; chip++) {
        pen.fillStyle = random() > 0.4 ? '#a8a8a8' : '#6a6a6a'
        pen.beginPath()
        pen.ellipse(
          random() * 512,
          random() * 512,
          2 + random() * 4,
          1 + random() * 2,
          random() * 3,
          0,
          7,
        )
        pen.fill()
      }
    },
    [6, 2],
  ),
)

export const tiles = once(() =>
  draw(
    256,
    256,
    (pen) => {
      pen.fillStyle = '#9b978e'
      pen.fillRect(0, 0, 256, 256)
      pen.fillStyle = '#cfcbc2'
      pen.fillRect(3, 3, 250, 250)
    },
    [16, 5.25],
  ),
)

export const fabric = once(() =>
  draw(
    128,
    128,
    (pen, random) => {
      for (let y = 0; y < 128; y += 2)
        for (let x = 0; x < 128; x += 2) {
          const light = 130 + random() * 70 + ((x + y) % 4 ? 0 : 30)
          pen.fillStyle = `rgb(${light} ${light} ${light})`
          pen.fillRect(x, y, 2, 2)
        }
    },
    [4, 4],
  ),
)

export const rug = once(() =>
  draw(680, 520, (pen, random) => {
    pen.fillStyle = '#a65f45'
    pen.fillRect(0, 0, 680, 520)
    pen.fillStyle = '#d8c9ae'
    pen.fillRect(28, 28, 624, 464)
    pen.strokeStyle = '#a65f45'
    pen.lineWidth = 5
    pen.strokeRect(48, 48, 584, 424)
    for (let x = 100; x < 640; x += 80)
      for (let y = 100; y < 440; y += 80) {
        pen.beginPath()
        pen.moveTo(x, y - 18)
        pen.lineTo(x + 18, y)
        pen.lineTo(x, y + 18)
        pen.lineTo(x - 18, y)
        pen.closePath()
        pen.stroke()
      }
    for (let speck = 0; speck < 9000; speck++) {
      pen.fillStyle = `rgb(60 40 20 / ${random() * 0.13})`
      pen.fillRect(random() * 680, random() * 520, 3, 2)
    }
  }),
)

export const terrazzo = once(() =>
  draw(
    512,
    512,
    (pen, random) => {
      pen.fillStyle = '#b3aea3'
      pen.fillRect(0, 0, 512, 512)
      const colours = ['#a09b90', '#c6c1b6', '#938e84', '#b0a08d']
      for (let chip = 0; chip < 1500; chip++) {
        pen.fillStyle = colours[Math.floor(random() * colours.length)]
        pen.beginPath()
        pen.ellipse(
          random() * 512,
          random() * 512,
          1.5 + random() * 5,
          1 + random() * 3,
          random() * 3,
          0,
          7,
        )
        pen.fill()
      }
    },
    [5, 2.2],
  ),
)

/** Brick houses across the street, seen through every window. */
export const street = once(() =>
  draw(1024, 512, (pen, random) => {
    const sky = pen.createLinearGradient(0, 0, 0, 380)
    sky.addColorStop(0, '#b7ccd8')
    sky.addColorStop(1, '#ece3d3')
    pen.fillStyle = sky
    pen.fillRect(0, 0, 1024, 512)
    pen.fillStyle = '#6f8b74'
    for (let x = 0; x < 1024; x += 34) {
      pen.beginPath()
      pen.arc(x, 330 + random() * 30, 34 + random() * 24, 0, 7)
      pen.fill()
    }
    for (let house = 0; house < 4; house++) {
      const x = 20 + house * 258
      const top = 230 + random() * 20
      pen.fillStyle = ['#9a5040', '#8a4633', '#a45b46', '#ece2cf'][house]
      pen.fillRect(x, top, 214, 300)
      pen.fillStyle = 'rgb(40 15 10 / 0.12)'
      for (let y = top; y < 512; y += 6) pen.fillRect(x, y, 214, 1)
      pen.fillStyle = ['#a5482f', '#7f3a2b', '#99452f', '#8d3f2d'][house]
      pen.beginPath()
      pen.moveTo(x - 14, top)
      pen.lineTo(x + 107, top - 130)
      pen.lineTo(x + 228, top)
      pen.fill()
      for (const wx of [30, 126])
        for (const wy of [40, 140]) {
          pen.fillStyle = '#f6f4ee'
          pen.fillRect(x + wx, top + wy, 58, 66)
          pen.fillStyle = '#4b626d'
          pen.fillRect(x + wx + 5, top + wy + 5, 22, 56)
          pen.fillRect(x + wx + 31, top + wy + 5, 22, 56)
        }
    }
    pen.fillStyle = '#4c6b4c'
    pen.fillRect(0, 460, 1024, 52)
  }),
)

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
