import type { Look } from '../../../../convex/lib/look'
import { canvasOf, faceOfPerson, textureOf } from './draw'
import type { Palette, Pen } from './draw'
import { EYE_HEIGHT, FACE } from './shape'
import { INK_COLOR } from './toon'

/** The faces that everyone can make, side by side in one picture. */
export const MOODS = [
  'plain',
  'shut',
  'glad',
  'sad',
  /** A quiet smile, for something soft under your hand. */
  'tender',
  'worried',
  /** Shouting. */
  'furious',
  /** Clenched teeth. */
  'annoyed',
  /** A look from the side. */
  'jealous',
  'drunk',
  'ill',
] as const
export type Mood = (typeof MOODS)[number]
/** Calm people have dots for eyes. In these moods, their eyes pop open. */
const MOODS_WITH_WIDE_EYES = [
  'sad',
  'worried',
  'furious',
  'annoyed',
  'jealous',
  'drunk',
  'ill',
] as const satisfies ReadonlyArray<Mood>
type Pop = (typeof MOODS_WITH_WIDE_EYES)[number]
const doesPop = (mood: Mood): mood is Pop =>
  (MOODS_WITH_WIDE_EYES as ReadonlyArray<Mood>).includes(mood)

const SIZE = { w: 640, h: 480 }
/** How the faces lie beside each other in the picture. */
const [ACROSS, DOWN] = [2, Math.ceil(MOODS.length / 2)]
export const FACES = { across: ACROSS, down: DOWN }

/** Where on the picture that face is. */
export const placeOf = (mood: Mood): [number, number] => {
  const index = MOODS.indexOf(mood)
  return [
    (index % ACROSS) / ACROSS,
    1 - (Math.floor(index / ACROSS) + 1) / DOWN,
  ]
}

/** From the middle of the face to each eye, in centimetres. */
const EYES_APART_CM = 21.5
/** Where the eyes are in one picture of a face, from 0 to 1. */
export const EYES_AT = {
  side: EYES_APART_CM / 100 / FACE.w,
  up: 0.5 + (EYE_HEIGHT - FACE.middle) / FACE.h,
}

const [WHITE, BLUSH, TONGUE, MOUTH] = [
  '#fffdf6',
  '#ee6a62',
  '#e8737b',
  '#3a1220',
]
/** How thick a line is. */
const LINE_WIDTH = 1.5

type Dot = readonly [x: number, y: number]
const SIDES = [-1, 1] as const

export function drawFaces(look: Look, colors: Palette) {
  const { canvas, pen } = canvasOf(SIZE.w * ACROSS, SIZE.h * DOWN)
  pen.lineCap = pen.lineJoin = 'round'
  MOODS.forEach((mood, index) => {
    pen.save()
    pen.translate(
      (index % ACROSS) * SIZE.w,
      Math.floor(index / ACROSS) * SIZE.h,
    )
    pen.beginPath()
    pen.rect(1, 1, SIZE.w - 2, SIZE.h - 2)
    pen.clip()
    // From here on in centimetres from between the eyes, and down is more.
    pen.translate(SIZE.w / 2, SIZE.h * (1 - EYES_AT.up))
    pen.scale(SIZE.w / FACE.w / 100, SIZE.h / FACE.h / 100)
    drawMood(pen, look, colors, mood)
    pen.restore()
  })
  const texture = textureOf(canvas)
  texture.repeat.set(1 / ACROSS, 1 / DOWN)
  return texture
}

function drawMood(pen: Pen, look: Look, colors: Palette, mood: Mood) {
  const own = faceOfPerson(look.person)
  skinTone(pen, mood)
  if (own.freckles)
    for (const side of SIDES)
      for (const [x, y] of [
        [12, 7],
        [15.5, 5.6],
        [15, 9],
      ])
        egg(pen, side * x, y, 0.6, 0.6, 'rgba(110, 62, 30, 0.6)')
  if (doesPop(mood)) wideEyes(pen, look, colors, mood)
  else calmEyes(pen, own.eyes, colors, mood)
  pen.save()
  pen.translate(0, 10.6)
  pen.scale(0.82, 0.82)
  drawMouth(pen, own.mouth, mood)
  pen.restore()
  if (look.glasses) drawGlasses(pen, look.glasses)
}

/** Red cheeks, and green ones. */
function skinTone(pen: Pen, mood: Mood) {
  pen.save()
  if (mood === 'ill') {
    pen.translate(0, 17)
    pen.scale(1.9, 1)
    const green = pen.createRadialGradient(0, 0, 3, 0, 0, 15)
    green.addColorStop(0, 'rgba(146, 182, 84, 0.75)')
    green.addColorStop(1, 'rgba(146, 182, 84, 0)')
    pen.fillStyle = green
    pen.fillRect(-16, -16, 32, 32)
  }
  if (mood === 'drunk') {
    pen.globalAlpha = 0.6
    for (const side of SIDES) egg(pen, side * 20, 7.6, 8.7, 2.6, BLUSH)
    egg(pen, 0, 4.5, 3.4, 2.2, BLUSH)
  }
  if (mood === 'furious') {
    pen.globalAlpha = 0.5
    for (const side of SIDES) egg(pen, side * 25, 8.4, 6, 3, BLUSH)
  }
  if (mood === 'tender' || mood === 'glad') {
    pen.globalAlpha = 0.4
    for (const side of SIDES)
      egg(pen, side * (EYES_APART_CM + 2), 7, 3.6, 2.1, BLUSH)
  }
  pen.restore()
}

/** Eyes that are only a dot, a little different for everybody. */
function calmEyes(
  pen: Pen,
  kind: ReturnType<typeof faceOfPerson>['eyes'],
  { eyes }: Palette,
  mood: Exclude<Mood, Pop>,
) {
  const r = { dots: 3.4, round: 3.9, lashes: 3.4, sparkle: 4.2, wide: 4.4 }[
    kind
  ]
  for (const side of SIDES) {
    const x = side * EYES_APART_CM
    if (mood === 'shut') line(pen, [x - 3.8, 0], [x, 2.6], [x + 3.8, 0])
    else if (mood === 'glad')
      line(pen, [x - 4, 1.6], [x, -5.4], [x + 4, 1.6], 1.7)
    else if (mood === 'tender')
      line(pen, [x - 4, -0.4], [x, 4.2], [x + 4, -0.4], 1.6)
    else {
      egg(pen, x, 0, r, r * 1.06, eyes)
      if (kind === 'sparkle') {
        egg(pen, x + 1.4, -1.6, 1.3, 1.3, WHITE)
        egg(pen, x - 1.5, 1.7, 0.7, 0.7, WHITE)
      }
      if (kind === 'wide') egg(pen, x + 1.5, -1.7, 1.2, 1.2, WHITE)
      if (kind === 'lashes')
        for (const [up, out] of [
          [1.9, 2.4],
          [0.2, 2.9],
        ])
          line(
            pen,
            [x + side * 2.9, -up],
            [x + side * 4, -up - 0.5],
            [x + side * (2.9 + out), -up - 1.5],
            1.1,
          )
    }
  }
}

/** Half the size of a white, and one for each eye where they differ. */
const EYE_WHITE_SIZES: Partial<Record<Pop, readonly [right: Dot, left: Dot]>> =
  {
    worried: [
      [8, 8.8],
      [8, 8.8],
    ],
    drunk: [
      [7.4, 7],
      [8.8, 9.4],
    ],
  }
const USUAL = [
  [8.4, 7.8],
  [8.4, 7.8],
] as const

/** Eyes with white around the dot, for whenever something gets to them. */
function wideEyes(pen: Pen, look: Look, colors: Palette, mood: Pop) {
  const white = mood === 'ill' ? '#f3f0cc' : WHITE
  SIDES.forEach((side, i) => {
    // They have to fit into their glasses.
    const x = side * (look.glasses ? EYES_APART_CM : EYES_APART_CM - 4.5)
    const tight = look.glasses ? 0.8 : 1
    const [w, h] = (EYE_WHITE_SIZES[mood] ?? USUAL)[i].map(
      (part) => part * tight,
    )
    /** Where they look, and how big the dot is. Then the lid and its tilt. */
    const { at, r, lid }: { at: Dot; r: number; lid?: Dot } = {
      furious: {
        at: [-side * 2, 1.8] as const,
        r: 2,
        lid: [-1.4, -side * 0.44] as const,
      },
      annoyed: {
        at: [-side * 1.6, 1.8] as const,
        r: 2.7,
        lid: [-1.8, -side * 0.34] as const,
      },
      jealous: {
        at: [4.6, 1.6] as const,
        r: 2.7,
        lid: [side > 0 ? -2.6 : -0.6, -side * 0.2] as const,
      },
      drunk: {
        at: [side * 3, side * 1.6] as const,
        r: side > 0 ? 2 : 2.9,
        lid: [side > 0 ? -4.4 : 0, -0.08] as const,
      },
      ill: {
        at: [-side, 3.6] as const,
        r: 2.1,
        lid: [-0.4, side * 0.18] as const,
      },
      sad: {
        at: [-side * 1.4, 2.8] as const,
        r: 2.9,
        lid: [-3, side * 0.38] as const,
      },
      worried: { at: [0, 0] as const, r: 1.7 },
    }[mood]
    const outline = () => {
      pen.beginPath()
      pen.ellipse(x, -0.4, w, h, 0, 0, Math.PI * 2)
    }
    outline()
    pen.fillStyle = white
    pen.fill()
    pen.save()
    pen.clip()
    egg(pen, x + at[0] * tight, at[1] * tight, r, r * 1.12, colors.eyes)
    if (lid) {
      pen.translate(x, lid[0] * tight)
      pen.rotate(lid[1])
      pen.fillStyle = colors.skin
      pen.fillRect(-20, -30, 40, 30)
      pen.fillStyle = 'rgba(60, 20, 50, 0.13)'
      pen.fillRect(-20, -30, 40, 30)
      line(pen, [-20, 0], [0, 0], [20, 0], mood === 'furious' ? 2.2 : 1.6)
    }
    pen.restore()
    outline()
    ink(pen, 1.35)
    if (mood === 'ill') line(pen, [x - 5, 9.6], [x, 11.4], [x + 5, 9.6], 0.9)
    if (mood === 'worried')
      line(pen, [x + side * 5.4, -10.6], [x, -12.4], [x - side * 4, -14])
    if (mood === 'furious')
      line(pen, [x + side * 8, -13], [x, -10.4], [x - side * 7, -5.4], 2.8)
  })
}

function drawMouth(
  pen: Pen,
  kind: ReturnType<typeof faceOfPerson>['mouth'],
  mood: Mood,
) {
  /** An open one, with what is in it. */
  const open = (
    shape: string,
    { tongue, teeth }: { tongue?: Dot; teeth?: number } = {},
  ) => {
    const path = new Path2D(shape)
    pen.fillStyle = MOUTH
    pen.fill(path)
    pen.save()
    pen.clip(path)
    if (tongue) egg(pen, ...tongue, 6.4, 4.6, TONGUE)
    if (teeth !== undefined) {
      pen.fillStyle = WHITE
      pen.fillRect(-20, -20, 40, 20 + teeth)
    }
    pen.restore()
    ink(pen, LINE_WIDTH, path)
  }
  switch (mood) {
    case 'glad':
      open('M-12.5-3.4 Q0 .6 12.5-3.4 C12 12-12 12-12.5-3.4 Z', {
        tongue: [0, 8.4],
        teeth: -0.2,
      })
      break
    case 'tender':
      line(pen, [-7, 0], [0, 6], [7, 0])
      break
    case 'furious':
      open('M-11 9 C-13-7 13-7 11 9 Q0 5.6-11 9 Z', {
        tongue: [0, 9.6],
        teeth: -0.8,
      })
      break
    case 'annoyed': {
      const teeth = new Path2D(
        'M-11 4.6 Q0-3.8 11 4.6 Q10.8 7.8 9 7.8 Q0 1.8-9 7.8 Q-10.8 7.8-11 4.6 Z',
      )
      pen.fillStyle = WHITE
      pen.fill(teeth)
      pen.save()
      pen.clip(teeth)
      for (const x of [-6, -2, 2, 6])
        line(pen, [x, -5], [x, 2], [x * 1.08, 9], 0.9)
      pen.restore()
      ink(pen, LINE_WIDTH, teeth)
      break
    }
    case 'jealous':
      line(pen, [-5, 3.6], [2, -1.6], [10.6, 2.4])
      line(pen, [9.6, 0.2], [11.6, 1.6], [11.2, 4], 1.1)
      break
    case 'drunk': {
      open('M-10-1 C-4 2.4 5-3.4 11-2.4 C12 7-3 9-10-1 Z', { tongue: [4.6, 6] })
      // The tongue is out.
      const tongue = new Path2D('M1.6 3.4 C.8 12 9.4 12 8.6 2.2')
      pen.fillStyle = TONGUE
      pen.fill(tongue)
      ink(pen, 1.2, tongue)
      break
    }
    case 'ill':
      pen.beginPath()
      for (let i = 0; i <= 40; i++)
        pen.lineTo(
          -9.4 + (18.8 * i) / 40,
          3 + Math.sin((i / 40) * Math.PI * 5) * 1.7,
        )
      ink(pen, LINE_WIDTH)
      break
    case 'worried':
      open('M-4 2 C-4-3 4-3 4 2 C4 7-4 7-4 2 Z')
      break
    case 'sad':
      line(pen, [-8, 5], [0, -2], [8, 5])
      break
    default:
      if (kind === 'open')
        open('M-7-1.4 Q0 .8 7-1.4 C7 8-7 8-7-1.4 Z', { tongue: [0, 6.4] })
      else if (kind === 'cat') {
        line(pen, [-7.4, 0], [-4, 5], [0, 0])
        line(pen, [0, 0], [4, 5], [7.4, 0])
      } else if (kind === 'small') line(pen, [-5, 0.4], [0, 3], [5.4, -0.2])
      else {
        line(pen, [-9, 0.6], [0, 3], [10.4, -0.8])
        if (kind !== 'tooth') break
        const tooth = new Path2D('M2.6 1.7 L5 5.8 L7.2.6 Z')
        pen.fillStyle = WHITE
        pen.fill(tooth)
        ink(pen, 1.1, tooth)
      }
  }
}

function drawGlasses(pen: Pen, kind: NonNullable<Look['glasses']>) {
  const [w, h] = [8.2, 7.6]
  const color = kind === 'round' ? '#a9742a' : INK_COLOR
  for (const side of SIDES) {
    pen.beginPath()
    if (kind === 'round')
      pen.ellipse(side * EYES_APART_CM, 0, w, h * 1.05, 0, 0, Math.PI * 2)
    else pen.roundRect(side * EYES_APART_CM - w, -h, w * 2, h * 2, 2.5)
    pen.fillStyle =
      kind === 'sun' ? 'rgba(35, 28, 36, 0.96)' : 'rgba(255, 255, 255, 0.25)'
    pen.fill()
    ink(pen, 1.7, undefined, color)
    // Around to where ears would be.
    const end = side * (EYES_APART_CM + w)
    line(pen, [end, -1], [side * 40, 0], [side * 60, 1], 1.7, color)
  }
  line(
    pen,
    [w - EYES_APART_CM, -1],
    [0, -3],
    [EYES_APART_CM - w, -1],
    1.7,
    color,
  )
}

function egg(
  pen: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  pen.fillStyle = color
  pen.beginPath()
  pen.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  pen.fill()
}

/** Draws along `path`, or along the last one there was. */
function ink(pen: Pen, thick: number, path?: Path2D, color = INK_COLOR) {
  pen.strokeStyle = color
  pen.lineWidth = thick
  if (path) pen.stroke(path)
  else pen.stroke()
}

/** A line that bends towards `by` on its way. */
function line(
  pen: Pen,
  from: Dot,
  by: Dot,
  to: Dot,
  thick = LINE_WIDTH,
  color = INK_COLOR,
) {
  pen.beginPath()
  pen.moveTo(...from)
  pen.quadraticCurveTo(...by, ...to)
  ink(pen, thick, undefined, color)
}
