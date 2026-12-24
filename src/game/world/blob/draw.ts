import { CanvasTexture, Color, SRGBColorSpace } from 'three'
import {
  CLOTHES_COLORS,
  EYE_COLORS,
  HAIR_COLORS,
  SKIN_COLORS,
} from '../../../../convex/lib/look'
import type { Look, OutfitId, PersonId } from '../../../../convex/lib/look'
import type { Slot } from './clay'
import { CUTS, PICTURE } from './shape'
import { INK_COLOR } from './toon'

const { low: BOTTOM, waist: WAIST, collar: COLLAR, high: TALLEST } = PICTURE

/** The color of a hairstyle, if they have not picked one. */
const DEFAULT_HAIR_COLORS = '#3a3436'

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
  pebble: {
    skin: '#f8d7b8',
    hair: DEFAULT_HAIR_COLORS,
    accent: '#d8484a',
    eyes: 'dots',
    mouth: 'smile',
  },
}

/** What is special about the eyes and the mouth of a person. */
export const faceOfPerson = (person: PersonId) => OWN[person]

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
  jumper: {
    top: '#f3efe6',
    bottom: '#5b8bcb',
    shoes: '#cf4540',
    stripe: '#cf4540',
  },
  rollneck: {
    top: '#548f62',
    bottom: '#d8bf94',
    shoes: '#85593c',
    stripe: '#f3efe6',
  },
  zip: {
    top: '#3b3a40',
    bottom: '#d8bf94',
    shoes: '#f3efe6',
    stripe: '#f3efe6',
  },
  puffer: {
    top: '#cf4540',
    bottom: '#3b3a40',
    shoes: '#f3efe6',
    stripe: '#f3efe6',
  },
  cosy: {
    top: '#e2ae3c',
    bottom: '#3b4c74',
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
  const picked = colorOf(HAIR_COLORS, look.hair)
  // Whoever has a hairstyle picked the color for that. Ears and tips that match
  // the skin go on matching it.
  const hair =
    (look.hairstyle ? null : picked) ??
    (own.hair === own.skin ? skin : own.hair)
  const colors = {
    skin,
    hair,
    locks: picked ?? DEFAULT_HAIR_COLORS,
    accent: own.accent,
    top: colorOf(CLOTHES_COLORS, look.top) ?? wear.top,
    bottom: colorOf(CLOTHES_COLORS, look.bottom) ?? wear.bottom,
    shoes: colorOf(CLOTHES_COLORS, look.shoes) ?? wear.shoes,
    stripe: wear.stripe,
    ink: INK_COLOR,
    eyes: colorOf(EYE_COLORS, look.eyes) ?? INK_COLOR,
  } satisfies Record<Slot | 'eyes', string>
  return Object.fromEntries(
    Object.entries(colors).map(([part, color]) => [part, vivid(color)]),
  ) as typeof colors
}

/** What everyone turns who feels that bad, whatever color they were. */
const ILL_COLOR = '#d3dcb4'
const PALEST = 0.72
const paler = (color: string, share: number) =>
  `#${new Color(color).lerp(new Color(ILL_COLOR), share * PALEST).getHexString()}`

/** Sunny rooms wash colors out, so they are drawn a little too strong. */
function vivid(color: string) {
  const { h, s, l } = new Color(color).getHSL({ h: 0, s: 0, l: 0 })
  return `#${new Color().setHSL(h, Math.min(1, s * 1.2), l * 0.93).getHexString()}`
}
export type Palette = ReturnType<typeof paletteOf>

/** The same for everyone, every time: a drawing that stays as it is. */
function seededDice(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

export function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, pen: canvas.getContext('2d')! }
}
export function textureOf(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export type Pen = CanvasRenderingContext2D
type Dot = readonly [x: number, y: number]

/** A line by hand: it wavers, and it is thinner where the pen comes down. */
function inked(
  pen: Pen,
  points: ReadonlyArray<Dot>,
  thick: number,
  color = INK_COLOR,
  seed = 1,
) {
  const next = seededDice(seed * 977 + points.length)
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
const PICTURE_AROUND_M = 1.75
const px = (metres: number) => (metres / PICTURE_AROUND_M) * SIZE
const across = (side: number) => SIZE / 2 + px(side)
const down = (y: number) => (1 - (y - BOTTOM) / (TALLEST - BOTTOM)) * SIZE

/**
 * What is wrapped around the body: skin and clothes. A big top is made of cloth
 * of its own (see coat.ts) and only drawn where it hangs in the closet.
 */
export function drawBody(look: Look, colors: Palette, hangs = false) {
  const { canvas, pen } = canvasOf(SIZE, SIZE)
  const { outfit, person } = look
  const line = 6
  const fill = (color: string, from: number, to: number) => {
    pen.fillStyle = color
    pen.fillRect(0, down(to), SIZE, down(from) - down(to))
  }
  const all = (y: number, thick = line, color = INK_COLOR, seed = 1) =>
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
    color = INK_COLOR,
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
  if (CUTS[outfit].big && !hangs) {
    fill(bottom, BOTTOM, TALLEST)
    return textureOf(canvas)
  }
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
      const x = (i / 64 - 0.5) * PICTURE_AROUND_M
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

  const zipper = () =>
    draw(
      [
        [0, WAIST],
        [0, COLLAR],
      ],
      5,
    )

  switch (outfit) {
    case 'jumper':
      for (const y of [0.93, 1]) fill(stripe, y, y + 0.035)
      ribs(WAIST, 0.045)
      pants()
      break
    case 'rollneck':
      ribs(WAIST, 0.045)
      ribs(COLLAR - 0.05, 0.046)
      pants()
      break
    case 'zip':
      ribs(WAIST, 0.045)
      zipper()
      for (const side of [-1, 1])
        draw(
          [
            [side * 0.05, COLLAR - 0.02],
            [side * 0.06, COLLAR - 0.12],
          ],
          6.5,
          2,
          stripe,
        )
      pants()
      break
    case 'puffer':
      for (const y of [0.88, 0.96, 1.04]) all(y, 5)
      zipper()
      pants()
      break
    case 'cosy':
      ribs(WAIST, 0.045)
      draw([
        [-0.12, COLLAR],
        [0, 0.92],
        [0.12, COLLAR],
      ])
      draw([
        [0, 0.92],
        [0, WAIST],
      ])
      for (const y of [0.83, 0.88]) button(0.03, y, stripe)
      pants()
      break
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
            (i / 48 - 0.5) * PICTURE_AROUND_M,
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
        const back = side * (PICTURE_AROUND_M / 2)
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
      const next = seededDice(5)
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
      all(WAIST + 0.06, 5, INK_COLOR, 4)
      draw(bow([0, COLLAR - 0.002], 0.17, -0.06), 5)
      area(bow([0, COLLAR], 0.165, -0.055), skin)
      break
    }
    case 'cardigan': {
      fill(bottom, BOTTOM, WAIST)
      for (let i = 0; i < 26; i++) {
        const x = (i / 26 - 0.5) * PICTURE_AROUND_M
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
    all(COLLAR, 7, INK_COLOR, 3)
    all(BOTTOM + 0.012, 6, INK_COLOR, 6)
  }

  return textureOf(canvas)
}

/** The same for clothes on a hanger. Many hang side by side, so it is small. */
export function drawClothes(look: Look, colors: Palette) {
  const whole = drawBody(look, colors, true)
  const { canvas, pen } = canvasOf(SIZE / 2, SIZE / 2)
  pen.drawImage(whole.image as HTMLCanvasElement, 0, 0, SIZE / 2, SIZE / 2)
  whole.dispose()
  return textureOf(canvas)
}
