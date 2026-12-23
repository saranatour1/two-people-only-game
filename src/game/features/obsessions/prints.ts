import { CanvasTexture, SRGBColorSpace } from 'three'

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

const made = new Map<string, CanvasTexture>()
/** Everything printed here is drawn once and then shared. */
function print(
  key: string,
  [width, height]: [number, number],
  paint: (pen: CanvasRenderingContext2D) => void,
) {
  let texture = made.get(key)
  if (!texture) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    paint(canvas.getContext('2d')!)
    texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    made.set(key, texture)
  }
  return texture
}

/** Breaks a line where it gets too long. */
function wrapped(
  pen: CanvasRenderingContext2D,
  text: string,
  width: number,
): Array<string> {
  const lines: Array<string> = []
  for (const word of text.split(' ')) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word
    if (lines.length && pen.measureText(longer).width <= width)
      lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

export const cardPrint = ({
  name,
  text,
  strength,
  paper,
  shiny,
}: {
  name: string
  text: string
  strength: number
  paper: string
  shiny: boolean
}) =>
  print(`card ${name}`, [384, 556], (pen) => {
    pen.fillStyle = shiny ? '#d9b64c' : '#ecd47a'
    pen.fillRect(0, 0, 384, 556)
    const back = pen.createLinearGradient(0, 0, 384, 556)
    back.addColorStop(0, '#ffffff')
    back.addColorStop(0.25, paper)
    back.addColorStop(1, paper)
    pen.fillStyle = back
    pen.fillRect(18, 18, 348, 520)

    pen.fillStyle = '#1d1a16'
    pen.textBaseline = 'middle'
    pen.font = `700 29px ${FONT}`
    pen.fillText(name, 34, 44, 230)
    pen.textAlign = 'right'
    pen.font = `800 30px ${FONT}`
    pen.fillText(String(strength), 350, 44)

    // The window for the picture, with rays behind it.
    pen.save()
    pen.beginPath()
    pen.rect(34, 70, 316, 266)
    pen.clip()
    pen.fillStyle = '#f7f1df'
    pen.fillRect(34, 70, 316, 266)
    pen.fillStyle = paper
    pen.globalAlpha = 0.55
    for (let ray = 0; ray < 12; ray++) {
      const angle = (ray / 12) * Math.PI * 2
      pen.beginPath()
      pen.moveTo(192, 215)
      pen.lineTo(192 + Math.cos(angle) * 400, 215 + Math.sin(angle) * 400)
      pen.lineTo(
        192 + Math.cos(angle + 0.26) * 400,
        215 + Math.sin(angle + 0.26) * 400,
      )
      pen.fill()
    }
    pen.restore()
    pen.strokeStyle = '#c9a53f'
    pen.lineWidth = 7
    pen.strokeRect(34, 70, 316, 266)

    pen.fillStyle = 'rgba(255, 255, 255, 0.72)'
    pen.fillRect(34, 356, 316, 162)
    pen.fillStyle = '#1d1a16'
    pen.textAlign = 'left'
    pen.font = `600 27px ${FONT}`
    wrapped(pen, text, 280).forEach((line, index) =>
      pen.fillText(line, 52, 396 + index * 37),
    )
  })

/** Handwriting on a paper label. */
export const label = (name: string) =>
  print(`label ${name}`, [384, 176], (pen) => {
    pen.fillStyle = '#f7f2e2'
    pen.fillRect(0, 0, 384, 176)
    pen.strokeStyle = '#b3372b'
    pen.lineWidth = 6
    pen.strokeRect(12, 12, 360, 152)
    pen.fillStyle = '#25304a'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.font = `italic 700 74px ${FONT}`
    pen.fillText(name, 192, 92, 320)
  })

const SCREENS = {
  phone: (pen: CanvasRenderingContext2D) => {
    pen.fillStyle = '#9db860'
    pen.fillRect(0, 0, 256, 148)
    pen.fillStyle = '#1f2a16'
    // The snake has been waiting since 2001.
    for (const [x, y] of [
      [2, 6],
      [3, 6],
      [4, 6],
      [5, 6],
      [5, 5],
      [5, 4],
      [6, 4],
      [7, 4],
      [8, 4],
      [11, 4],
    ])
      pen.fillRect(18 + x * 17, 12 + y * 15, 15, 13)
    pen.strokeStyle = '#1f2a16'
    pen.lineWidth = 5
    pen.strokeRect(10, 10, 236, 128)
  },
  radio: (pen: CanvasRenderingContext2D) => {
    pen.fillStyle = '#ffd98c'
    pen.fillRect(0, 0, 256, 148)
    pen.fillStyle = '#4a2c10'
    pen.font = `700 26px ${FONT}`
    pen.textBaseline = 'middle'
    for (const [name, x] of [
      ['Bremen', 10],
      ['Wien', 116],
      ['Paris', 186],
    ] as const)
      pen.fillText(name, x, 46)
    for (let x = 10; x < 250; x += 12)
      pen.fillRect(x, 84, 3, x % 36 === 10 ? 44 : 24)
    pen.fillStyle = '#c2281c'
    pen.fillRect(92, 14, 7, 122)
  },
  snow: (pen: CanvasRenderingContext2D) => {
    let seed = 11
    for (let y = 0; y < 148; y += 3)
      for (let x = 0; x < 256; x += 3) {
        seed = (seed * 16807) % 2147483647
        const light = 40 + (seed % 200)
        pen.fillStyle = `rgb(${light}, ${light}, ${light + 8})`
        pen.fillRect(x, y, 3, 3)
      }
  },
  prompt: (pen: CanvasRenderingContext2D) => {
    pen.fillStyle = '#f4f1e8'
    pen.fillRect(0, 0, 256, 148)
    pen.fillStyle = '#1f2326'
    pen.textBaseline = 'middle'
    pen.textAlign = 'center'
    pen.font = `600 23px ui-monospace, Menlo, Consolas, monospace`
    ;['make it good.', 'no, better.', 'please.'].forEach((line, index) =>
      pen.fillText(line, 128, 38 + index * 36),
    )
  },
  toaster: (pen: CanvasRenderingContext2D) => {
    pen.fillStyle = '#0f1518'
    pen.fillRect(0, 0, 256, 148)
    pen.fillStyle = '#ffb052'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.font = `700 40px ${FONT}`
    pen.fillText('Are you', 128, 50)
    pen.fillText('sure?', 128, 98)
  },
  robot: (pen: CanvasRenderingContext2D) => {
    pen.fillStyle = '#101518'
    pen.fillRect(0, 0, 256, 148)
    pen.strokeStyle = '#58d5ff'
    pen.lineCap = 'round'
    pen.lineWidth = 13
    // Eyes and mouth, all of them smiling.
    for (const [x, y, r, from, to] of [
      [74, 66, 22, Math.PI, Math.PI * 2],
      [182, 66, 22, Math.PI, Math.PI * 2],
      [128, 82, 30, 0.35, Math.PI - 0.35],
    ]) {
      pen.beginPath()
      pen.arc(x, y, r, from, to)
      pen.stroke()
    }
  },
}

export const screen = (name: keyof typeof SCREENS) =>
  print(`screen ${name}`, [256, 148], SCREENS[name])
