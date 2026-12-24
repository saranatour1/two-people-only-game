import { CanvasTexture, Color, RepeatWrapping, SRGBColorSpace } from 'three'
import type { Texture } from 'three'
import {
  CLOTHES_COLORS,
  EYE_COLORS,
  HAIR_COLORS,
  SKIN_COLORS,
} from '../../../../convex/lib/look'
import type { Look, OutfitId, PersonId } from '../../../../convex/lib/look'
import { BOTTOM, COLLAR, EYES, FACE, TALLEST, WAIST } from './shape'
import type { Slot } from './clay'

/** Everything on a blob is drawn with this pencil. */
export const INK = '#2a1e20'

type Own = {
  skin: string
  hair: string
  accent: string
  eyes: 'dots' | 'round' | 'lashes' | 'sparkle' | 'wide'
  mouth: 'smile' | 'cat' | 'open' | 'small' | 'tooth'
  belly?: true
  freckles?: true
}
const OWN: Record<PersonId, Own> = {
  sprout: {
    skin: '#8fd3b0',
    hair: '#5fa05a',
    accent: '#5fa05a',
    eyes: 'dots',
    mouth: 'smile',
  },
  drop: {
    skin: '#83bdea',
    hair: '#83bdea',
    accent: '#ffffff',
    eyes: 'sparkle',
    mouth: 'small',
  },
  flop: {
    skin: '#f2a3bd',
    hair: '#f2a3bd',
    accent: '#fbe0e6',
    eyes: 'round',
    mouth: 'cat',
    belly: true,
  },
  honey: {
    skin: '#f3c95c',
    hair: '#f3c95c',
    accent: '#8a5a34',
    eyes: 'dots',
    mouth: 'cat',
    belly: true,
  },
  imp: {
    skin: '#ee7f6d',
    hair: '#f6e4c0',
    accent: '#f6e4c0',
    eyes: 'wide',
    mouth: 'tooth',
  },
  moth: {
    skin: '#b79ade',
    hair: '#5d4a78',
    accent: '#5d4a78',
    eyes: 'sparkle',
    mouth: 'smile',
    belly: true,
  },
  toadstool: {
    skin: '#f3e3c3',
    hair: '#d64c45',
    accent: '#fbf4e6',
    eyes: 'dots',
    mouth: 'small',
  },
  cloud: {
    skin: '#dfeaf3',
    hair: '#ffffff',
    accent: '#ffffff',
    eyes: 'lashes',
    mouth: 'smile',
  },
  daisy: {
    skin: '#a5cf6d',
    hair: '#ffffff',
    accent: '#f0b93a',
    eyes: 'round',
    mouth: 'open',
  },
  dino: {
    skin: '#7fbf7a',
    hair: '#f0a04c',
    accent: '#f0a04c',
    eyes: 'wide',
    mouth: 'tooth',
    belly: true,
  },
  swirl: {
    skin: '#f3dcae',
    hair: '#f4a9bd',
    accent: '#f4a9bd',
    eyes: 'lashes',
    mouth: 'cat',
  },
  tuft: {
    skin: '#f2a65a',
    hair: '#8a4c28',
    accent: '#8a4c28',
    eyes: 'dots',
    mouth: 'open',
    freckles: true,
  },
  pear: {
    skin: '#d3d65e',
    hair: '#6da04a',
    accent: '#7d5236',
    eyes: 'dots',
    mouth: 'smile',
    freckles: true,
  },
  star: {
    skin: '#6570ac',
    hair: '#f5d35e',
    accent: '#f5d35e',
    eyes: 'sparkle',
    mouth: 'small',
  },
  bow: {
    skin: '#f6b7a2',
    hair: '#cf4560',
    accent: '#cf4560',
    eyes: 'round',
    mouth: 'smile',
  },
  beanie: {
    skin: '#6cc0bd',
    hair: '#e2ae3c',
    accent: '#f6ecd6',
    eyes: 'lashes',
    mouth: 'small',
  },
}

const WEAR: Record<
  OutfitId,
  { top: string; bottom: string; shoes: string; stripe: string }
> = {
  none: {
    top: '#ffffff',
    bottom: '#ffffff',
    shoes: '#d8bf94',
    stripe: '#ffffff',
  },
  stripes: {
    top: '#f3efe6',
    bottom: '#3b4c74',
    shoes: '#cf4540',
    stripe: '#cf4540',
  },
  sweater: {
    top: '#e2ae3c',
    bottom: '#85593c',
    shoes: '#85593c',
    stripe: '#f3efe6',
  },
  dungarees: {
    top: '#f3efe6',
    bottom: '#5b8bcb',
    shoes: '#e2ae3c',
    stripe: '#f3efe6',
  },
  hoodie: {
    top: '#8a63ab',
    bottom: '#3b3a40',
    shoes: '#f3efe6',
    stripe: '#f3efe6',
  },
  raincoat: {
    top: '#f0c33c',
    bottom: '#f0c33c',
    shoes: '#cf4540',
    stripe: '#f3efe6',
  },
  shirt: {
    top: '#c9dcee',
    bottom: '#85593c',
    shoes: '#3b3a40',
    stripe: '#ffffff',
  },
  dress: {
    top: '#cf4540',
    bottom: '#cf4540',
    shoes: '#3b3a40',
    stripe: '#fbf4e6',
  },
  cardigan: {
    top: '#548f62',
    bottom: '#d8bf94',
    shoes: '#85593c',
    stripe: '#f3efe6',
  },
  vest: {
    top: '#85593c',
    bottom: '#3b4c74',
    shoes: '#3b3a40',
    stripe: '#f3efe6',
  },
  apron: {
    top: '#9cb7d0',
    bottom: '#f3efe6',
    shoes: '#85593c',
    stripe: '#cf4540',
  },
  scarf: {
    top: '#cf4540',
    bottom: '#cf4540',
    shoes: '#85593c',
    stripe: '#f3efe6',
  },
}

const colorOf = (
  colors: ReadonlyArray<{ id: string; color: string }>,
  id: string | null,
) => colors.find((one) => one.id === id)?.color

/** The color of every part of someone. */
export function paletteOf(look: Look, pallor = 0) {
  const [own, wear] = [OWN[look.person], WEAR[look.outfit]]
  const healthy = colorOf(SKIN_COLORS, look.skin) ?? own.skin
  const skin = pallor ? paler(healthy, pallor) : healthy
  // Ears and tips that match the skin go on matching it.
  const hair =
    colorOf(HAIR_COLORS, look.hair) ?? (own.hair === own.skin ? skin : own.hair)
  const colors = {
    skin,
    hair,
    accent: own.accent,
    top: colorOf(CLOTHES_COLORS, look.top) ?? wear.top,
    bottom: colorOf(CLOTHES_COLORS, look.bottom) ?? wear.bottom,
    shoes: colorOf(CLOTHES_COLORS, look.shoes) ?? wear.shoes,
    stripe: wear.stripe,
    eyes: colorOf(EYE_COLORS, look.eyes) ?? INK,
  } satisfies Record<Slot | 'eyes', string>
  return Object.fromEntries(
    Object.entries(colors).map(([part, color]) => [part, vivid(color)]),
  ) as typeof colors
}

/** What everyone turns who feels that bad, whatever color they were. */
const PALE = '#d3dcb4'
const PALEST = 0.72
const paler = (color: string, share: number) =>
  `#${new Color(color).lerp(new Color(PALE), share * PALEST).getHexString()}`

/** Sunny rooms wash colors out, so they are drawn a little too strong. */
function vivid(color: string) {
  const { h, s, l } = new Color(color).getHSL({ h: 0, s: 0, l: 0 })
  return `#${new Color().setHSL(h, Math.min(1, s * 1.2), l * 0.93).getHexString()}`
}
export type Palette = ReturnType<typeof paletteOf>

/** The same for everyone, every time: a drawing that stays as it is. */
function dice(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, pen: canvas.getContext('2d')! }
}
function textureOf(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Crayon strokes that leave a little paper. White, to go over any color. */
function crayon(size: number) {
  const { canvas, pen } = canvasOf(size, size)
  const next = dice(7)
  pen.fillStyle = '#f7f7f7'
  pen.fillRect(0, 0, size, size)
  pen.lineCap = 'round'
  for (let i = 0; i < size * 3.4; i++) {
    const [x, y] = [next() * size, next() * size]
    const long = 14 + next() * 34
    const lean = -0.9 + next() * 0.35
    const dark = next() < 0.55
    pen.strokeStyle = dark
      ? `rgba(120, 105, 120, ${0.05 + next() * 0.09})`
      : `rgba(255, 255, 255, ${0.2 + next() * 0.4})`
    pen.lineWidth = 1 + next() * 2.6
    // Once more on the other side, so that the picture repeats.
    for (const [dx, dy] of [
      [0, 0],
      [-size, 0],
      [0, -size],
      [size, 0],
      [0, size],
    ]) {
      pen.beginPath()
      pen.moveTo(x + dx, y + dy)
      pen.lineTo(x + dx + Math.cos(lean) * long, y + dy + Math.sin(lean) * long)
      pen.stroke()
    }
  }
  return canvas
}
let strokes: HTMLCanvasElement | null = null
let grain: Texture | null = null
const crayonStrokes = () => (strokes ??= crayon(512))
/** For everything that is a single color. */
export function crayonTexture() {
  if (grain) return grain
  grain = textureOf(crayonStrokes())
  grain.wrapS = grain.wrapT = RepeatWrapping
  return grain
}

type Pen = CanvasRenderingContext2D
type Dot = readonly [x: number, y: number]

/** A line by hand: it wavers, and it is thinner where the pen comes down. */
function inked(
  pen: Pen,
  points: ReadonlyArray<Dot>,
  thick: number,
  color = INK,
  seed = 1,
) {
  const next = dice(seed * 977 + points.length)
  const path: Array<[number, number]> = []
  for (let i = 0; i < points.length - 1; i++) {
    const [[ax, ay], [bx, by]] = [points[i], points[i + 1]]
    const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 7))
    for (let j = i ? 1 : 0; j <= steps; j++)
      path.push([ax + ((bx - ax) * j) / steps, ay + ((by - ay) * j) / steps])
  }
  pen.strokeStyle = color
  pen.lineCap = pen.lineJoin = 'round'
  let [offX, offY] = [0, 0]
  let last = path[0]
  path.slice(1).forEach(([x, y], index) => {
    offX = offX * 0.8 + (next() - 0.5) * thick * 0.28
    offY = offY * 0.8 + (next() - 0.5) * thick * 0.28
    const share = (index + 1) / path.length
    const press =
      0.72 + 0.28 * Math.sin(share * Math.PI) + (next() - 0.5) * 0.12
    pen.lineWidth = thick * press
    pen.beginPath()
    pen.moveTo(...last)
    last = [x + offX, y + offY]
    pen.lineTo(...last)
    pen.stroke()
  })
}
const bow = (
  [x, y]: Dot,
  w: number,
  h: number,
  from = 0,
  to = Math.PI,
): Array<Dot> =>
  Array.from({ length: 17 }, (_, i) => {
    const angle = from + ((to - from) * i) / 16
    return [x - Math.cos(angle) * w, y + Math.sin(angle) * h]
  })

const SIZE = 1024
/** Metres to the side of the front, and above the floor, on the picture. */
const AROUND = 1.75
const px = (metres: number) => (metres / AROUND) * SIZE
const across = (side: number) => SIZE / 2 + px(side)
const down = (y: number) => (1 - (y - BOTTOM) / (TALLEST - BOTTOM)) * SIZE

/** What is wrapped around the body: skin and clothes. */
export function drawBody(look: Look, colors: Palette) {
  const { canvas, pen } = canvasOf(SIZE, SIZE)
  const { outfit, person } = look
  const line = 6
  const fill = (color: string, from: number, to: number) => {
    pen.fillStyle = color
    pen.fillRect(0, down(to), SIZE, down(from) - down(to))
  }
  const all = (y: number, thick = line, color = INK, seed = 1) =>
    inked(
      pen,
      [
        [0, down(y)],
        [SIZE, down(y)],
      ],
      thick,
      color,
      seed,
    )
  const area = (points: ReadonlyArray<Dot>, color: string) => {
    pen.fillStyle = color
    pen.beginPath()
    points.forEach(([x, y]) => pen.lineTo(across(x), down(y)))
    pen.fill()
  }
  const draw = (
    points: ReadonlyArray<Dot>,
    thick = line,
    seed = 1,
    color = INK,
  ) =>
    inked(
      pen,
      points.map(([x, y]) => [across(x), down(y)] as const),
      thick,
      color,
      seed,
    )
  const button = (x: number, y: number, color: string, size = 0.013) => {
    pen.fillStyle = color
    pen.beginPath()
    pen.arc(across(x), down(y), px(size), 0, Math.PI * 2)
    pen.fill()
    draw(bow([x, y], size, size, 0, Math.PI * 2.1), 3.5)
  }

  fill(colors.skin, BOTTOM, TALLEST)
  if (OWN[person].belly && (outfit === 'none' || outfit === 'scarf')) {
    pen.fillStyle = 'rgba(255, 250, 238, 0.6)'
    pen.beginPath()
    pen.ellipse(across(0), down(0.8), px(0.22), px(0.36), 0, 0, Math.PI * 2)
    pen.fill()
  }
  const { top, bottom, stripe, skin } = colors
  if (outfit !== 'none' && outfit !== 'scarf') fill(top, BOTTOM, COLLAR)
  const pants = () => {
    fill(bottom, BOTTOM, WAIST)
    all(WAIST)
  }
  const pocket = (x: number, y: number, w: number, h: number, seed: number) =>
    draw(
      [
        [x - w, y + h],
        [x - w * 0.9, y],
        [x + w * 0.9, y],
        [x + w, y + h],
        [x - w, y + h],
      ],
      4.5,
      seed,
    )
  /** Little lines, as at the edge of something knitted. */
  const ribs = (y: number, tall: number) => {
    for (let i = 0; i < 64; i++) {
      const x = (i / 64 - 0.5) * AROUND
      draw(
        [
          [x, y],
          [x + 0.002, y + tall],
        ],
        2.5,
        i,
        'rgba(51, 39, 42, 0.45)',
      )
    }
  }

  switch (outfit) {
    case 'stripes':
      for (let y = WAIST + 0.02; y < COLLAR - 0.03; y += 0.082) {
        fill(stripe, y, y + 0.04)
        all(y, 2.5, 'rgba(51, 39, 42, 0.35)', y * 90)
      }
      pants()
      break
    case 'sweater': {
      const zigzag = (y: number, color: string) =>
        draw(
          Array.from({ length: 49 }, (_, i) => [
            (i / 48 - 0.5) * AROUND,
            y + (i % 2 ? 0.03 : -0.01),
          ]),
          9,
          y * 50,
          color,
        )
      zigzag(1.0, stripe)
      zigzag(0.94, stripe)
      ribs(WAIST, 0.045)
      ribs(COLLAR - 0.04, 0.036)
      pants()
      break
    }
    case 'dungarees': {
      pants()
      const bib: Array<Dot> = [
        [-0.15, WAIST - 0.01],
        [-0.135, 1.05],
        [0.135, 1.05],
        [0.15, WAIST - 0.01],
      ]
      area(bib, bottom)
      draw(bib)
      for (const side of [-1, 1]) {
        const strap: Array<Dot> = [
          [side * 0.09, 1.02],
          [side * 0.13, COLLAR],
          [side * 0.185, COLLAR],
          [side * 0.135, 1.02],
        ]
        area(strap, bottom)
        draw([strap[1], strap[0]], 4.5)
        draw([strap[2], strap[3]], 4.5)
        // Crossed at the back.
        const back = side * (AROUND / 2)
        area(
          [
            [back - side * 0.2, COLLAR],
            [back - side * 0.15, COLLAR],
            [back, 0.92],
            [back, 0.84],
          ],
          bottom,
        )
        button(side * 0.11, 1.03, '#f0c33c', 0.016)
      }
      pocket(0, 0.86, 0.065, 0.1, 5)
      break
    }
    case 'hoodie':
      pants()
      ribs(WAIST, 0.04)
      draw(
        [
          [-0.17, 0.85],
          [-0.12, 0.98],
          [0.12, 0.98],
          [0.17, 0.85],
        ],
        5,
        3,
      )
      for (const side of [-1, 1]) {
        draw(
          [
            [side * 0.045, COLLAR - 0.02],
            [side * 0.055, COLLAR - 0.11],
          ],
          6.5,
          2,
          stripe,
        )
      }
      break
    case 'raincoat':
      draw(
        [
          [0, BOTTOM],
          [0.004, 0.8],
          [0, COLLAR],
        ],
        5.5,
      )
      for (const y of [0.62, 0.78, 0.94, 1.08])
        button(0.035, y, '#fff6dc', 0.017)
      for (const side of [-1, 1])
        pocket(side * 0.19, 0.64, 0.065, 0.085, 4 + side)
      all(BOTTOM + 0.05, 3, 'rgba(51, 39, 42, 0.45)', 8)
      break
    case 'shirt':
      pants()
      draw(
        [
          [0, WAIST],
          [0, COLLAR - 0.03],
        ],
        4,
      )
      for (const y of [0.86, 0.95, 1.04]) button(0, y, stripe, 0.012)
      for (const side of [-1, 1]) {
        const flap: Array<Dot> = [
          [0, COLLAR - 0.005],
          [side * 0.055, COLLAR - 0.085],
          [side * 0.14, COLLAR - 0.005],
        ]
        area(flap, stripe)
        draw(flap, 4.5, 3 + side)
      }
      pocket(0.12, 0.95, 0.04, 0.065, 6)
      break
    case 'dress': {
      const next = dice(5)
      pen.fillStyle = stripe
      for (let row = 0; row < 8; row++)
        for (let i = 0; i < 18; i++) {
          pen.beginPath()
          pen.arc(
            ((i + (row % 2) / 2) / 18) * SIZE + next() * 6,
            down(BOTTOM + 0.05 + row * 0.095) + next() * 6,
            px(0.0135 + next() * 0.004),
            0,
            Math.PI * 2,
          )
          pen.fill()
        }
      all(WAIST + 0.06, 5, INK, 4)
      draw(bow([0, COLLAR - 0.002], 0.17, -0.06), 5)
      area(bow([0, COLLAR], 0.165, -0.055), skin)
      break
    }
    case 'cardigan': {
      fill(bottom, BOTTOM, WAIST)
      for (let i = 0; i < 26; i++) {
        const x = (i / 26 - 0.5) * AROUND
        draw(
          [
            [x, BOTTOM],
            [x + 0.004, WAIST - 0.03],
          ],
          3,
          i,
          'rgba(51, 39, 42, 0.4)',
        )
      }
      const front: Array<Dot> = [
        [-0.03, WAIST],
        [-0.13, COLLAR],
        [0.13, COLLAR],
        [0.03, WAIST],
      ]
      area(front, stripe)
      draw(front.slice(0, 2), 5)
      draw(front.slice(2), 5, 2)
      all(WAIST)
      for (const y of [0.86, 0.96])
        button(0.07 + (y - 0.86) * 0.25, y, '#fff6dc', 0.013)
      break
    }
    case 'vest': {
      const open: Array<Dot> = [
        [0, 0.94],
        [-0.1, COLLAR],
        [0.1, COLLAR],
      ]
      area(open, stripe)
      draw([open[1], open[0], open[2]], 5)
      draw(
        [
          [0, WAIST],
          [0, 0.94],
        ],
        4.5,
      )
      for (const y of [0.84, 0.9]) button(0.026, y, '#f0c33c', 0.012)
      // A small bow tie.
      for (const side of [-1, 1]) {
        const half: Array<Dot> = [
          [0, 1.13],
          [side * 0.05, 1.155],
          [side * 0.05, 1.1],
          [0, 1.13],
        ]
        area(half, '#cf4540')
        draw(half, 4, 2 + side)
      }
      pants()
      break
    }
    case 'apron': {
      const cloth: Array<Dot> = [
        [-0.25, BOTTOM + 0.06],
        [-0.27, WAIST],
        [-0.13, WAIST + 0.02],
        [-0.11, 1.09],
        [0.11, 1.09],
        [0.13, WAIST + 0.02],
        [0.27, WAIST],
        [0.25, BOTTOM + 0.06],
        [-0.25, BOTTOM + 0.06],
      ]
      all(WAIST, 9, bottom)
      area(cloth, bottom)
      draw(cloth)
      for (const side of [-1, 1])
        draw(
          [
            [side * 0.1, 1.08],
            [side * 0.14, COLLAR],
          ],
          8,
          3,
          bottom,
        )
      pocket(0, 0.64, 0.1, 0.1, 9)
      draw(
        [
          [-0.24, BOTTOM + 0.1],
          [0.24, BOTTOM + 0.1],
        ],
        6,
        4,
        stripe,
      )
      break
    }
  }
  if (outfit !== 'none' && outfit !== 'scarf') {
    all(COLLAR, 7, INK, 3)
    all(BOTTOM + 0.012, 6, INK, 6)
  }

  // Crayon over all of it.
  pen.globalCompositeOperation = 'multiply'
  pen.fillStyle = pen.createPattern(crayonStrokes(), 'repeat')!
  pen.fillRect(0, 0, SIZE, SIZE)
  return textureOf(canvas)
}

/** The same for clothes on a hanger. Many hang side by side, so it is small. */
export function drawClothes(look: Look, colors: Palette) {
  const whole = drawBody(look, colors)
  const { canvas, pen } = canvasOf(SIZE / 2, SIZE / 2)
  pen.drawImage(whole.image as HTMLCanvasElement, 0, 0, SIZE / 2, SIZE / 2)
  whole.dispose()
  return textureOf(canvas)
}

/** The faces that everyone can make, each in a quarter of the picture. */
export const MOODS = [
  'plain',
  'shut',
  'glad',
  'sad',
  /** Heavy lids and a quiet smile, for something soft under your hand. */
  'tender',
  /** Raised brows and a small round mouth. */
  'worried',
  /** Heavy lids, a mouth that is not sure, and a drop of sweat. */
  'ill',
  /** Brows down in the middle, and a mouth wide open to shout. */
  'furious',
] as const
export type Mood = (typeof MOODS)[number]
const FACE_SIZE = 512

/** How the faces lie beside each other in the picture. */
const [ACROSS, DOWN] = [2, Math.ceil(MOODS.length / 2)]
export const FACES = { across: ACROSS, down: DOWN }

export function drawFace(look: Look, colors: Palette) {
  const { canvas, pen } = canvasOf(FACE_SIZE * ACROSS, FACE_SIZE * DOWN)
  MOODS.forEach((mood, index) => {
    pen.save()
    pen.translate(
      (index % ACROSS) * FACE_SIZE,
      Math.floor(index / ACROSS) * FACE_SIZE,
    )
    pen.beginPath()
    pen.rect(0, 0, FACE_SIZE, FACE_SIZE)
    pen.clip()
    drawMood(pen, look, colors, mood)
    pen.restore()
  })
  const texture = textureOf(canvas)
  texture.repeat.set(1 / ACROSS, 1 / DOWN)
  return texture
}
/** Where on the picture that face is. */
export const placeOf = (mood: Mood): [number, number] => {
  const index = MOODS.indexOf(mood)
  return [
    (index % ACROSS) / ACROSS,
    1 - (Math.floor(index / ACROSS) + 1) / DOWN,
  ]
}

const apartOf = (person: Look['person']) =>
  OWN[person].eyes === 'wide' ? 0.098 : 0.086
/** Faces are laid out small, and drawn this much bigger. */
const BIG = 1.25
/** Where the eyes are in one picture of a face, from 0 to 1. */
export const eyesOf = (person: Look['person']) => ({
  side: (apartOf(person) * BIG) / FACE.w,
  up: 0.5 - (FACE.middle - EYES) / FACE.h,
})

function drawMood(pen: Pen, look: Look, colors: Palette, mood: Mood) {
  const own = OWN[look.person]
  const big = BIG
  const wide = (metres: number) => ((metres * big) / FACE.w) * FACE_SIZE
  const tall = (metres: number) => ((metres * big) / FACE.h) * FACE_SIZE
  const at = (x: number, y: number): Dot => [
    FACE_SIZE / 2 + wide(x),
    FACE_SIZE / 2 + tall((FACE.middle - EYES) / big - y),
  ]
  const egg = (x: number, y: number, w: number, h: number, color: string) => {
    pen.fillStyle = color
    pen.beginPath()
    pen.ellipse(...at(x, y), wide(w), tall(h), 0, 0, Math.PI * 2)
    pen.fill()
  }
  const arc = (
    x: number,
    y: number,
    w: number,
    h: number,
    thick: number,
    color = INK,
    seed = 1,
  ) => inked(pen, bow(at(x, y), wide(w), tall(h)), thick, color, seed)
  const apart = apartOf(look.person)
  const line = 9

  // Rosy cheeks, scribbled.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = side * (apart + 0.042) + (i - 2) * 0.009
      inked(
        pen,
        [at(x - 0.005, -0.074), at(x + 0.006, -0.046)],
        7,
        'rgba(226, 84, 96, 0.42)',
        i + 3,
      )
    }
    if (own.freckles)
      for (const [x, y] of [
        [0.03, -0.045],
        [0.048, -0.034],
        [0.044, -0.056],
      ])
        egg(side * x, y, 0.0035, 0.0035, 'rgba(110, 62, 30, 0.6)')
  }

  const dark = colors.eyes
  for (const side of [-1, 1]) {
    const x = side * apart
    if (mood === 'shut') arc(x, 0, 0.026, 0.017, line, INK, 2 + side)
    else if (mood === 'glad') arc(x, -0.012, 0.027, -0.032, line, INK, 2 + side)
    else {
      // Under the lid only the lower part of the eye is left.
      const lid = mood === 'tender' || mood === 'ill'
      const [w, h] = {
        dots: [0.0215, 0.029],
        round: [0.027, 0.033],
        lashes: [0.024, 0.031],
        sparkle: [0.03, 0.038],
        wide: [0.034, 0.036],
      }[own.eyes]
      const lidded = h * 0.42
      if (lid) {
        pen.save()
        pen.beginPath()
        const [left, top] = at(x - 0.06, lidded + 0.006)
        pen.rect(left, top, wide(0.12), tall(0.12))
        pen.clip()
      }
      if (own.eyes === 'wide') {
        egg(x, 0, w, h, '#fffdf6')
        inked(pen, bow(at(x, 0), wide(w), tall(h), 0, Math.PI * 2.05), 6)
        egg(x - side * 0.004, -0.002, 0.025, 0.028, dark)
        egg(x - side * 0.004 + 0.009, 0.01, 0.008, 0.009, '#ffffff')
      } else {
        egg(x, 0, w, h, dark)
        if (dark !== INK) {
          inked(pen, bow(at(x, 0), wide(w), tall(h), 0, Math.PI * 2.05), 5)
          egg(x, -0.001, w * 0.5, h * 0.55, INK)
        }
        egg(x + w * 0.35, h * 0.38, w * 0.33, h * 0.3, '#ffffff')
        if (own.eyes === 'sparkle')
          egg(x - w * 0.35, -h * 0.42, w * 0.2, h * 0.18, '#ffffff')
        if (own.eyes === 'lashes') {
          for (const [up, out] of [
            [0.02, 0.017],
            [0.007, 0.02],
          ])
            inked(
              pen,
              [
                at(x + side * w * 0.8, up),
                at(x + side * (w * 0.8 + out), up + 0.01),
              ],
              6,
            )
        }
      }
      if (lid) {
        pen.restore()
        arc(x, lidded - 0.004, w * 1.1, -0.013, line * 0.8, INK, 2 + side)
      }
    }
    if (mood === 'worried' || mood === 'ill')
      inked(
        pen,
        [at(x - side * 0.022, 0.078), at(x + side * 0.018, 0.064)],
        6.5,
        INK,
        5,
      )
    else if (mood === 'sad')
      inked(
        pen,
        [at(x - side * 0.024, 0.066), at(x + side * 0.02, 0.05)],
        6.5,
        INK,
        5,
      )
    else if (mood === 'furious')
      inked(
        pen,
        [at(x - side * 0.03, 0.034), at(x + side * 0.03, 0.068)],
        13,
        INK,
        5,
      )
    else if (mood === 'glad' || own.eyes !== 'wide')
      arc(x, 0.056, 0.016, -0.008, 5, INK, 7)
  }

  const low = -0.052
  if (mood === 'sad') arc(0, low - 0.022, 0.02, -0.014, 7.5)
  else if (mood === 'furious') {
    egg(0, low - 0.018, 0.032, 0.026, '#8c2f3d')
    egg(0, low - 0.002, 0.022, 0.006, '#fffdf6')
    inked(
      pen,
      bow(at(0, low - 0.018), wide(0.032), tall(0.026), 0, Math.PI * 2.05),
      8,
    )
  } else if (mood === 'worried') {
    egg(0, low - 0.012, 0.0125, 0.0145, '#8c2f3d')
    inked(
      pen,
      bow(at(0, low - 0.012), wide(0.0125), tall(0.0145), 0, Math.PI * 2.05),
      6,
    )
  } else if (mood === 'tender') arc(0, low + 0.002, 0.031, 0.022, 7.5)
  else if (mood === 'ill') {
    // Up and down, like the rest of them.
    const wave = Array.from({ length: 17 }, (_, i) =>
      at(
        (i / 16 - 0.5) * 0.062,
        low - 0.012 + Math.sin((i / 16) * Math.PI * 3) * 0.006,
      ),
    )
    inked(pen, wave, 7.5, INK, 6)
    const [x, y] = [-(apart + 0.066), 0.03]
    const tip = at(x, y + 0.026)
    pen.fillStyle = '#9fd3ee'
    pen.beginPath()
    pen.moveTo(...tip)
    pen.quadraticCurveTo(...at(x - 0.016, y + 0.004), ...at(x, y - 0.012))
    pen.quadraticCurveTo(...at(x + 0.016, y + 0.004), ...tip)
    pen.fill()
    pen.lineWidth = 4
    pen.strokeStyle = INK
    pen.stroke()
  } else if (mood === 'glad' || own.mouth === 'open') {
    const open = mood === 'glad' ? 0.036 : 0.027
    const mouth = bow(at(0, low + 0.008), wide(0.03), tall(open))
    pen.fillStyle = '#8c2f3d'
    pen.beginPath()
    mouth.forEach((dot) => pen.lineTo(...dot))
    pen.closePath()
    pen.fill()
    pen.save()
    pen.clip()
    egg(0, low - open * 0.75, 0.018, 0.013, '#f08a94')
    pen.restore()
    inked(pen, [...mouth, mouth[0]], 6.5)
  } else if (own.mouth === 'cat') {
    egg(0, low + 0.017, 0.0115, 0.008, INK)
    arc(-0.0155, low, 0.0155, 0.015, 6.5, INK, 3)
    arc(0.0155, low, 0.0155, 0.015, 6.5, INK, 4)
  } else {
    const w = own.mouth === 'small' ? 0.014 : 0.027
    arc(0, low, w, w * 0.72, 7)
    if (own.mouth === 'tooth') {
      const tooth = [
        at(0.006, low - 0.017),
        at(0.011, low - 0.034),
        at(0.018, low - 0.013),
      ]
      pen.fillStyle = '#fffdf6'
      pen.beginPath()
      tooth.forEach((dot) => pen.lineTo(...dot))
      pen.fill()
      inked(pen, tooth, 4)
    }
  }

  const { glasses } = look
  if (!glasses) return
  const frame = {
    round: { w: 0.052, h: 0.052, color: '#8f6a2e', power: 2 },
    square: { w: 0.054, h: 0.043, color: '#2b2526', power: 5 },
    sun: { w: 0.06, h: 0.047, color: '#2b2526', power: 3 },
  }[glasses]
  for (const side of [-1, 1]) {
    const rim = Array.from({ length: 33 }, (_, i): Dot => {
      const angle = (i / 32) * Math.PI * 2.03
      const bend = (part: number) =>
        Math.sign(part) * Math.abs(part) ** (2 / frame.power)
      return at(
        side * apart + bend(Math.cos(angle)) * frame.w,
        bend(Math.sin(angle)) * frame.h,
      )
    })
    pen.fillStyle =
      glasses === 'sun' ? 'rgba(43, 37, 38, 0.94)' : 'rgba(255, 255, 255, 0.22)'
    pen.beginPath()
    rim.forEach((dot) => pen.lineTo(...dot))
    pen.fill()
    if (glasses === 'sun')
      inked(
        pen,
        [at(side * apart - 0.03, -0.005), at(side * apart - 0.008, 0.026)],
        8,
        'rgba(255, 255, 255, 0.55)',
      )
    inked(pen, rim, 9, frame.color, 4 + side)
    // Around to where ears would be.
    inked(
      pen,
      [at(side * (apart + frame.w), 0.008), at(side * 0.23, 0.014)],
      9,
      frame.color,
    )
  }
  inked(
    pen,
    bow(at(0, 0.006), wide(apart - frame.w), -tall(0.012)),
    8,
    frame.color,
  )
}
