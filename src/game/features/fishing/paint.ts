import { steadyRandom } from '../../../../convex/lib/fishing.ts'
import type { CatchId } from '../../../../convex/lib/fishing.ts'
import { LOOKS } from './looks.ts'
import type { FishId, FishLook, JunkId } from './looks.ts'

/**
 * Draws a fish from the side, nose to the right. The same picture is in the book
 * and around the body that you hold, so the two always match.
 */

/** The body ends here and the tail goes on to 1, in parts of the whole length. */
export const BODY_END = 0.83
/** How high a picture is, next to its length. */
export const PICTURE_HEIGHT_SHARE = 0.72
/** Room around the fish, in parts of its length. */
export const MARGIN_SHARE = 0.03

export const isFish = (id: CatchId): id is FishId => Object.hasOwn(LOOKS, id)

const ease = (share: number) => share * share * (3 - 2 * share)

/** How high the body is along the way from the nose to the tail, from 0 to 1. */
export function depthAt({ hump, root, blunt }: FishLook, t: number) {
  if (t <= hump) {
    const share = Math.max(0, t / hump)
    return Math.sin((share * Math.PI) / 2) ** (1.05 - 0.6 * blunt)
  }
  return 1 - (1 - root) * ease((t - hump) / (1 - hump))
}
/** The back and the belly at a point, in parts of the whole length. */
export function edgesAt(look: FishLook, t: number) {
  const high = depthAt(look, t) * look.deep * BODY_END
  return { top: high * look.arch, bottom: -high * (1 - look.arch) }
}

type Pen = CanvasRenderingContext2D
const mix = (one: string, other: string, share: number) =>
  `color-mix(in srgb, ${other} ${Math.round(share * 100)}%, ${one})`

/** A fish on a canvas that is `size` pixels long. */
export function paintFish(pen: Pen, id: FishId, size: number) {
  const look = LOOKS[id]
  const scale = size * (1 - 2 * MARGIN_SHARE)
  /** From the nose, and up from the middle, both in parts of its length. */
  const x = (along: number) => size * MARGIN_SHARE + (1 - along) * scale
  const y = (up: number) => (size * PICTURE_HEIGHT_SHARE) / 2 - up * scale
  const at = (t: number, up: number) => [x(t * BODY_END), y(up)] as const
  const dice = (salt: string | number) => steadyRandom(`${id} ${salt}`)
  pen.lineJoin = pen.lineCap = 'round'

  const dark = mix(look.fins, '#1c1a12', 0.45)
  /** Fills a fin, and draws the bones in it. */
  const fan = (
    path: Path2D,
    color: string,
    rays: ReadonlyArray<readonly [number, number, number, number]>,
  ) => {
    pen.fillStyle = color
    pen.fill(path)
    pen.save()
    pen.clip(path)
    pen.strokeStyle = mix(color, '#1c1a12', 0.35)
    pen.lineWidth = scale * 0.003
    pen.globalAlpha = 0.6
    pen.beginPath()
    for (const [ax, ay, bx, by] of rays) {
      pen.moveTo(ax, ay)
      pen.lineTo(bx, by)
    }
    pen.stroke()
    pen.restore()
    pen.strokeStyle = mix(color, '#1c1a12', 0.5)
    pen.lineWidth = scale * 0.0035
    pen.stroke(path)
  }

  // Fins first: the body covers where they grow.
  for (const [side, fins] of [
    [1, look.top],
    [-1, look.under],
  ] as const)
    for (const { from, to, high, spiny, sail, color = look.fins } of fins) {
      const steps = Math.max(6, Math.round((to - from) * 36))
      const path = new Path2D()
      const rays: Array<[number, number, number, number]> = []
      const edge = (t: number) => {
        const { top, bottom } = edgesAt(look, t)
        return side > 0 ? top : bottom
      }
      path.moveTo(...at(from, edge(from) * 0.6))
      const long = to - from
      for (let step = 0; step <= steps; step++) {
        const share = step / steps
        const t = from + long * share
        const shape = sail
          ? 0.72 + 0.4 * Math.sin(share * 3)
          : long > 0.35
            ? Math.min(1, share * 7, (1 - share) * 6 + 0.25)
            : (1 - 0.62 * share) * Math.min(1, share * 5 + 0.5)
        const saw = spiny && step % 2 ? 0.76 : 1
        const lean = high * 0.45 * shape + long * 0.1
        const tip = at(t + lean, edge(t) + side * high * shape * saw)
        path.lineTo(...tip)
        rays.push([...at(t, edge(t) * 0.8), ...tip])
      }
      path.lineTo(...at(to, edge(to) * 0.6))
      path.closePath()
      fan(path, color, rays)
    }

  // The tail.
  {
    const { top, bottom } = edgesAt(look, 1)
    const wide = {
      forked: 0.13,
      straight: 0.115,
      round: Math.max(0.045, look.deep * 0.3),
      point: 0.022,
      shark: 0.12,
    }[look.tail]
    const path = new Path2D()
    const root = BODY_END - 0.03
    path.moveTo(x(root), y(top))
    if (look.tail === 'round' || look.tail === 'point') {
      const end = look.tail === 'point' ? 1 : 0.97
      path.bezierCurveTo(
        x(BODY_END + 0.05),
        y(wide * 1.1),
        x(end),
        y(look.tail === 'point' ? wide * 0.6 : wide * 1.1),
        x(end),
        y(0),
      )
      path.bezierCurveTo(
        x(end),
        y(look.tail === 'point' ? -wide * 0.6 : -wide * 1.1),
        x(BODY_END + 0.05),
        y(-wide * 1.1),
        x(root),
        y(bottom),
      )
    } else {
      const upper = look.tail === 'shark' ? 0.13 : wide
      const lower = look.tail === 'shark' ? 0.07 : wide
      const notch = look.tail === 'straight' ? 0.965 : 0.915
      path.quadraticCurveTo(x(BODY_END + 0.04), y(upper * 0.5), x(1), y(upper))
      path.quadraticCurveTo(x(notch), y(upper * 0.4), x(notch), y(0))
      path.quadraticCurveTo(
        x(notch),
        y(-lower * 0.4),
        x(look.tail === 'shark' ? 0.94 : 1),
        y(-lower),
      )
      path.quadraticCurveTo(
        x(BODY_END + 0.04),
        y(-lower * 0.5),
        x(root),
        y(bottom),
      )
    }
    path.closePath()
    fan(
      path,
      look.fins,
      Array.from({ length: 15 }, (_, index) => {
        const up = (index / 14) * 2 - 1
        return [
          x(BODY_END - 0.02),
          y(up * top * 0.8),
          x(1),
          y(up * wide * 1.15),
        ]
      }),
    )
  }

  // The body.
  const body = new Path2D()
  const STEPS = 60
  for (let step = 0; step <= STEPS; step++) {
    const t = step / STEPS
    body.lineTo(...at(t * 1.01, edgesAt(look, t).top))
  }
  for (let step = STEPS; step >= 0; step--) {
    const t = step / STEPS
    body.lineTo(...at(t * 1.01, edgesAt(look, t).bottom))
  }
  body.closePath()
  pen.save()
  pen.clip(body)
  const [high, low] = [
    look.deep * BODY_END * look.arch,
    -look.deep * BODY_END * (1 - look.arch),
  ]
  // Column by column, so that the colors follow the body to the tail.
  const columns = 90
  for (let column = 0; column < columns; column++) {
    const t = (column + 0.5) / columns
    const { top, bottom } = edgesAt(look, t)
    const colors = pen.createLinearGradient(0, y(top), 0, y(bottom))
    colors.addColorStop(0, look.back)
    colors.addColorStop(0.22, mix(look.back, look.side, 0.45))
    colors.addColorStop(0.45, look.side)
    colors.addColorStop(0.68, mix(look.side, look.belly, 0.45))
    colors.addColorStop(1, look.belly)
    pen.fillStyle = colors
    const left = x(((column + 1.2) / columns) * BODY_END * 1.01)
    pen.fillRect(
      left,
      y(high) - 2,
      (scale * BODY_END * 1.4) / columns + 1,
      (high - low) * scale + 4,
    )
  }

  if (look.scales > 0) {
    const step = look.deep * 0.075 + 0.006
    pen.strokeStyle = mix(look.back, '#14120c', 0.3)
    pen.lineWidth = scale * 0.0022
    pen.globalAlpha = Math.min(0.6, 0.24 * look.scales)
    for (let row = -14; row <= 14; row++)
      for (let along = 0.24; along < 1; along += step) {
        const t = along + (row % 2 ? step / 2 : 0)
        const [cx, cy] = at(t, row * step * 0.5)
        pen.beginPath()
        pen.arc(cx, cy, step * scale * 0.52, Math.PI * 0.62, Math.PI * 1.38)
        pen.stroke()
      }
    pen.globalAlpha = 1
  }

  look.marks?.forEach((mark, layer) => {
    const inside = (index: number, down = 0.9, head = 0.24) => {
      const t = head + dice(`${layer} t ${index}`) * (0.98 - head)
      const { top, bottom } = edgesAt(look, t)
      const deep = 0.06 + dice(`${layer} y ${index}`) * down * 0.94
      return at(t, top + (bottom - top) * deep)
    }
    switch (mark.is) {
      case 'bars':
        pen.fillStyle = mark.color
        for (let index = 0; index < mark.count; index++) {
          const t = 0.27 + (index / (mark.count - 1)) * 0.66
          const { top, bottom } = edgesAt(look, t)
          const long = (0.62 + 0.25 * dice(index)) * (top - bottom)
          pen.globalAlpha = 0.72
          pen.beginPath()
          pen.moveTo(...at(t - mark.wide / 1.4, top))
          pen.quadraticCurveTo(
            ...at(t - mark.wide / 3, top - long * 0.7),
            ...at(t + 0.004, top - long),
          )
          pen.quadraticCurveTo(
            ...at(t + mark.wide / 2, top - long * 0.6),
            ...at(t + mark.wide / 1.4, top),
          )
          pen.fill()
        }
        break
      case 'spots':
        for (let index = 0; index < mark.count; index++) {
          const [cx, cy] = inside(index, mark.down)
          const r = mark.size * scale * (0.65 + 0.6 * dice(`r ${index}`))
          if (mark.ring) {
            pen.fillStyle = mark.ring
            pen.globalAlpha = 0.75
            pen.beginPath()
            pen.arc(cx, cy, r * 1.7, 0, Math.PI * 2)
            pen.fill()
          }
          pen.fillStyle = mark.color
          pen.globalAlpha = 0.88
          pen.beginPath()
          pen.ellipse(cx, cy, r * 1.15, r * 0.85, 0, 0, Math.PI * 2)
          pen.fill()
        }
        break
      case 'stripe': {
        const wide = mark.wide
        pen.fillStyle = mark.color
        // Three on top of each other fade out at the edges.
        for (const share of [1, 0.7, 0.4]) {
          pen.globalAlpha = 0.33
          pen.beginPath()
          const edge = (t: number, side: number) => {
            const { top, bottom } = edgesAt(look, t)
            const down = mark.at + (side * wide * share) / 2
            return at(t, top + (bottom - top) * down)
          }
          for (let t = 0.13; t <= 1.001; t += 0.03) pen.lineTo(...edge(t, -1))
          for (let t = 1; t >= 0.129; t -= 0.03) pen.lineTo(...edge(t, 1))
          pen.fill()
        }
        break
      }
      case 'patches':
        pen.fillStyle = mark.color
        for (let index = 0; index < mark.count; index++) {
          const [cx, cy] = inside(index, 0.72, 0.1)
          const r = mark.size * scale * (0.6 + 0.7 * dice(`r ${index}`))
          pen.globalAlpha = 0.82
          pen.beginPath()
          for (let corner = 0; corner < 9; corner++) {
            const angle = (corner / 9) * Math.PI * 2
            const far = r * (0.7 + 0.5 * dice(`${index} ${corner}`))
            pen.lineTo(
              cx + Math.cos(angle) * far * 1.25,
              cy + Math.sin(angle) * far * 0.8,
            )
          }
          pen.closePath()
          pen.fill()
        }
        break
      case 'mirrors': {
        // On a carp big bare scales, and on a lamprey the holes it breathes with.
        const isLamprey = id === 'lamprey'
        for (let index = 0; index < (isLamprey ? 7 : 26); index++) {
          const t = isLamprey
            ? 0.085 + index * 0.017
            : 0.3 + (index % 13) * 0.053
          const { top, bottom } = edgesAt(look, t)
          const down = isLamprey ? 0.5 : index < 13 ? 0.13 : 0.52
          const [cx, cy] = at(t, top + (bottom - top) * down)
          const r = isLamprey
            ? scale * 0.0045
            : scale * 0.026 * (0.7 + 0.6 * dice(index))
          pen.globalAlpha = 0.9
          pen.fillStyle = isLamprey ? '#23272b' : '#e3c97f'
          pen.beginPath()
          pen.ellipse(cx, cy, r, r * 0.9, 0, 0, Math.PI * 2)
          pen.fill()
          if (isLamprey) continue
          pen.strokeStyle = '#5b4520'
          pen.lineWidth = scale * 0.003
          pen.stroke()
        }
      }
    }
    pen.globalAlpha = 1
  })

  // The line along its side, with which it feels the water.
  if (look.scales > 0) {
    pen.strokeStyle = mix(look.back, '#14120c', 0.25)
    pen.globalAlpha = 0.45
    pen.lineWidth = scale * 0.003
    pen.beginPath()
    for (let t = 0.24; t <= 1; t += 0.04) {
      const { top, bottom } = edgesAt(look, t)
      pen.lineTo(
        ...at(t, top + (bottom - top) * (0.38 + 0.12 * Math.sin(t * 3))),
      )
    }
    pen.stroke()
    pen.globalAlpha = 1
  }

  // Wet, so the light runs along its back.
  const shine = pen.createLinearGradient(0, y(high), 0, y(low))
  shine.addColorStop(0, 'rgb(255 255 255 / 0)')
  shine.addColorStop(0.24, 'rgb(255 255 255 / 0.3)')
  shine.addColorStop(0.4, 'rgb(255 255 255 / 0)')
  shine.addColorStop(0.8, 'rgb(30 25 15 / 0)')
  shine.addColorStop(1, 'rgb(30 25 15 / 0.22)')
  pen.fillStyle = shine
  pen.fillRect(0, 0, size, size * PICTURE_HEIGHT_SHARE)

  // Its head, with the cover over the gills.
  const headEnd = look.deep < 0.12 ? 0.1 : 0.23
  if (look.deep >= 0.12) {
    const { top, bottom } = edgesAt(look, headEnd)
    pen.strokeStyle = mix(look.back, '#14120c', 0.45)
    pen.lineWidth = scale * 0.0055
    pen.globalAlpha = 0.75
    pen.beginPath()
    pen.moveTo(...at(headEnd - 0.035, top * 0.75))
    pen.quadraticCurveTo(
      ...at(headEnd + 0.05, (top + bottom) / 2),
      ...at(headEnd - 0.06, bottom * 0.9),
    )
    pen.stroke()
    pen.globalAlpha = 1
  }
  pen.restore()

  // Around the whole of it.
  pen.strokeStyle = mix(look.back, '#14120c', 0.55)
  pen.lineWidth = scale * 0.005
  pen.stroke(body)

  // The fin behind the gills.
  {
    const long = Math.min(0.13, look.deep * 0.45 + 0.02)
    const { top, bottom } = edgesAt(look, headEnd + 0.03)
    const [fx, fy] = at(headEnd + 0.035, top + (bottom - top) * 0.7)
    const path = new Path2D()
    path.moveTo(fx, fy)
    path.quadraticCurveTo(
      fx - long * scale * 0.6,
      fy - long * scale * 0.12,
      fx - long * scale,
      fy + long * scale * 0.3,
    )
    path.quadraticCurveTo(
      fx - long * scale * 0.5,
      fy + long * scale * 0.5,
      fx,
      fy + long * scale * 0.16,
    )
    path.closePath()
    if (id !== 'lamprey')
      fan(
        path,
        look.fins,
        Array.from({ length: 6 }, (_, index) => [
          fx,
          fy + long * scale * 0.05,
          fx - long * scale,
          fy + long * scale * (0.05 + index * 0.08),
        ]),
      )
  }

  // Mouth, whiskers and eye.
  const { bottom } = edgesAt(look, 0.06)
  const mouthAt = look.jaw === 'under' ? 0.25 : look.jaw ? -0.55 : -0.12
  const mouth = Math.abs(bottom) * mouthAt
  pen.strokeStyle = mix(look.back, '#14120c', 0.7)
  pen.lineWidth = scale * 0.006
  pen.beginPath()
  const isPike = id === 'pike'
  pen.moveTo(...at(look.jaw === 'over' ? 0.03 : 0.004, mouth))
  pen.quadraticCurveTo(
    ...at(isPike ? 0.07 : 0.03, mouth * 0.7),
    ...at(isPike ? 0.115 : 0.055, mouth - 0.012),
  )
  pen.stroke()
  if (look.jaw === 'beak') {
    pen.fillStyle = look.back
    pen.beginPath()
    pen.ellipse(...at(0.012, 0.004), scale * 0.022, scale * 0.017, 0, 0, 7)
    pen.fill()
  }
  pen.strokeStyle = dark
  pen.lineWidth = scale * (look.deep > 0.17 && look.thick > 0.8 ? 0.006 : 0.004)
  look.whiskers?.forEach((long, index) => {
    const [wx, wy] = at(0.03 + index * 0.014, mouth - 0.004)
    // The long ones of a catfish reach back, and the others hang down.
    const isLong = long > 0.12
    pen.beginPath()
    pen.moveTo(wx, wy)
    pen.quadraticCurveTo(
      wx - long * scale * (isLong ? 0.3 : 0.1),
      wy + long * scale * (isLong ? 0.65 : 0.5),
      wx - long * scale * (isLong ? 0.95 : 0.35),
      wy + long * scale * (isLong ? 0.45 : 0.9),
    )
    pen.stroke()
  })
  const eye = 0.0155 * (look.eyes ?? 1) * (0.75 + look.deep)
  const eyeAt = id === 'pike' ? 0.125 : look.deep < 0.12 ? 0.045 : 0.1
  const { top } = edgesAt(look, eyeAt)
  const [ex, ey] = at(eyeAt, top * (look.thick > 0.9 ? 0.62 : 0.38))
  for (const [color, share] of [
    [mix(look.back, '#14120c', 0.6), 1.25],
    [look.eye, 1],
    ['#0d0c0a', 0.55],
  ] as const) {
    pen.fillStyle = color
    pen.beginPath()
    pen.arc(ex, ey, eye * scale * share, 0, Math.PI * 2)
    pen.fill()
  }
  pen.fillStyle = '#ffffff'
  pen.beginPath()
  pen.arc(
    ex + eye * scale * 0.3,
    ey - eye * scale * 0.35,
    eye * scale * 0.22,
    0,
    7,
  )
  pen.fill()
}

/** Everything else that hangs on a hook. */
function paintJunk(pen: Pen, id: JunkId, size: number) {
  const high = size * PICTURE_HEIGHT_SHARE
  pen.save()
  pen.translate(size / 2, high / 2)
  pen.scale(high / 100, high / 100)
  pen.lineJoin = pen.lineCap = 'round'
  pen.strokeStyle = '#2a1e20'
  pen.lineWidth = 2.4
  const shape = (color: string, path: string) => {
    const made = new Path2D(path)
    pen.fillStyle = color
    pen.fill(made)
    pen.stroke(made)
  }
  switch (id) {
    case 'boot':
      shape('#3f7d3c', 'M-20-42H8L10 8Q34 12 38 30V36H-20Z')
      shape('#2b2f2a', 'M-22 34H39Q40 43 34 43H-22Z')
      shape('#d9c04a', 'M-21-42H9V-33H-21Z')
      break
    case 'box':
      shape('#b98d62', 'M-34-8L4-16L34-4V30L-2 42L-34 26Z')
      shape('#a37a50', 'M-2 6L34-4V30L-2 42Z')
      shape('#cda679', 'M-34-8L-46-22L-8-32L4-16Z')
      shape('#cda679', 'M4-16L20-30L48-18L34-4Z')
      pen.fillStyle = '#6f5135'
      pen.globalAlpha = 0.55
      pen.fill(new Path2D('M-34 12L-2 26L34 14V30L-2 42L-34 26Z'))
      pen.globalAlpha = 1
      break
    case 'duck':
      shape('#ffcb2e', 'M-38 2Q-44 34-6 35Q36 36 34 8Q24 14 14 4Q-6-8-20 8Z')
      shape('#ffcb2e', 'M2-14A19 19 0 1 1 40-14A19 19 0 1 1 2-14Z')
      shape('#f08a1d', 'M38-16Q54-16 53-9Q46-4 37-7Z')
      shape('#f2b61f', 'M-22 12Q-8 6 6 14Q-2 28-16 24Z')
      pen.fillStyle = '#2a1e20'
      pen.beginPath()
      pen.arc(28, -19, 3.4, 0, 7)
      pen.fill()
      break
    case 'gnome':
      shape('#2f62a8', 'M-20 40Q-26 4 0 2Q26 4 20 40Z')
      shape(
        '#3a2a22',
        'M-20 38H-2V46H-24Q-24 40-20 38ZM20 38H2V46H24Q24 40 20 38Z',
      )
      shape('#f0c19c', 'M-14-12H14V4H-14Z')
      shape('#f6f3ea', 'M-17-6Q-18 26 0 28Q18 26 17-6Q8 4 0 2Q-8 4-17-6Z')
      shape('#d3352a', 'M-18-10Q-8-30 6-47Q14-28 18-10Q0-16-18-10Z')
      pen.fillStyle = '#e39b7b'
      pen.beginPath()
      pen.arc(0, -3, 4, 0, 7)
      pen.fill()
      pen.fillStyle = '#2a1e20'
      for (const side of [-7, 7]) {
        pen.beginPath()
        pen.arc(side, -8, 1.8, 0, 7)
        pen.fill()
      }
      break
    case 'can':
      shape('#b9bcbd', 'M-24-26V30Q0 42 24 30V-26Z')
      shape('#c6452f', 'M-24-14Q0-4 24-14V18Q0 30-24 18Z')
      shape('#8d9293', 'M-24-26A24 8 0 1 1 24-26A24 8 0 1 1-24-26Z')
      shape('#d5d8d8', 'M-22-30Q-26-50-2-46Q18-42 20-31Q0-38-22-30Z')
      shape('#f3d06a', 'M-10 6A10 7 0 1 1 10 6A10 7 0 1 1-10 6Z')
      break
    case 'bottle':
      shape('#7fb98f', 'M-9-34V-22Q-20-14-20 0V40Q0 47 20 40V0Q20-14 9-22V-34Z')
      shape('#2f6fae', 'M-11-46H11V-34H-11Z')
      shape('#f4f1e6', 'M-20 4Q0 11 20 4V26Q0 33-20 26Z')
      pen.beginPath()
      pen.moveTo(-9, 18)
      pen.quadraticCurveTo(0, 8, 9, 16)
      pen.moveTo(9, 16)
      pen.lineTo(9, 9)
      pen.moveTo(9, 16)
      pen.lineTo(2, 17)
      pen.stroke()
      break
    case 'tyre':
      shape('#2d2f31', 'M-44 0A44 44 0 1 1 44 0A44 44 0 1 1-44 0Z')
      shape('#46494c', 'M-33 0A33 33 0 1 1 33 0A33 33 0 1 1-33 0Z')
      shape('#ffffff', 'M-22 0A22 22 0 1 1 22 0A22 22 0 1 1-22 0Z')
      pen.lineWidth = 3
      for (let turn = 0; turn < 24; turn++) {
        const angle = (turn / 24) * Math.PI * 2
        const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
        pen.beginPath()
        pen.moveTo(cos * 36, sin * 36)
        pen.lineTo(cos * 43, sin * 43)
        pen.stroke()
      }
      shape('#5f8f45', 'M20-34Q36-46 30-18Q26-6 34 8Q20 0 22-16Q24-26 20-34Z')
      break
    case 'phone':
      shape(
        '#39465a',
        'M-19-40Q-19-46-13-46H13Q19-46 19-40V40Q19 46 13 46H-13Q-19 46-19 40Z',
      )
      shape('#a9c77a', 'M-13-34H13V-8H-13Z')
      pen.fillStyle = '#2a1e20'
      pen.fillRect(-9, -29, 3, 6)
      pen.fillRect(-4, -31, 3, 8)
      pen.fillRect(-9, -18, 16, 3)
      pen.fillStyle = '#e8e4d6'
      for (let key = 0; key < 12; key++)
        pen.fillRect(-13 + (key % 3) * 9.5, 1 + Math.floor(key / 3) * 10, 7, 6)
      break
    case 'trolley':
      shape('#dfe3e4', 'M-40-26H34L26 16H-26Z')
      pen.lineWidth = 1.6
      pen.beginPath()
      for (let bar = 1; bar < 7; bar++) {
        pen.moveTo(-40 + bar * 10.6, -26)
        pen.lineTo(-26 + bar * 7.4, 16)
      }
      for (const row of [-15, -5, 5]) {
        pen.moveTo(-36 + (row + 15) * 0.33, row)
        pen.lineTo(32 - (row + 15) * 0.2, row)
      }
      pen.stroke()
      pen.lineWidth = 2.4
      shape('#d3352a', 'M-54-34H-38V-27H-54Z')
      shape('#8d9293', 'M-26 16H26L30 28H-28Z')
      shape('#2b2f2a', 'M-28 34A6 6 0 1 1-16 34A6 6 0 1 1-28 34Z')
      shape('#2b2f2a', 'M18 34A6 6 0 1 1 30 34A6 6 0 1 1 18 34Z')
      break
    case 'umbrella':
      shape(
        '#8a5a33',
        'M-2-2H2V34Q2 44-8 44Q-17 44-17 35H-12Q-12 39-8 39Q-2 39-2 34Z',
      )
      shape(
        '#2f62a8',
        'M-44 4Q-40-38 0-40Q40-38 44 4Q36-5 29 4Q22-5 14 4Q7-5 0 4Q-7-5-14 4Q-22-5-29 4Q-36-5-44 4Z',
      )
      shape('#4f83c9', 'M-14 4Q-12-30 0-40Q12-30 14 4Q7-5 0 4Q-7-5-14 4Z')
      shape('#2a1e20', 'M-1.5-46H1.5V-39H-1.5Z')
      break
    case 'teeth':
      shape('#e27f86', 'M-36-20Q0-44 36-20L32-4H-32Z')
      shape('#e27f86', 'M-36 22Q0 46 36 22L32 6H-32Z')
      for (let tooth = 0; tooth < 6; tooth++) {
        const left = -30 + tooth * 10
        shape('#fbf7e6', `M${left}-12H${left + 10}V-3Q${left + 5} 3 ${left}-3Z`)
        shape('#fbf7e6', `M${left} 14H${left + 10}V6Q${left + 5} 0 ${left} 6Z`)
      }
      break
    case 'chest':
      shape('#8a5a33', 'M-42-2H42V36H-42Z')
      shape('#a06b3f', 'M-42-2Q-42-34 0-34Q42-34 42-2Z')
      shape('#e0b23c', 'M-42-6H42V4H-42Z')
      shape('#e0b23c', 'M-32-22Q-28-28-22-30V36H-32Z')
      shape('#e0b23c', 'M32-22Q28-28 22-30V36H32Z')
      shape('#f4d263', 'M-9-8H9V8Q9 16 0 16Q-9 16-9 8Z')
      pen.fillStyle = '#2a1e20'
      pen.beginPath()
      pen.arc(0, 1, 3, 0, 7)
      pen.fill()
      pen.fillRect(-1.2, 1, 2.4, 8)
  }
  pen.restore()
}

/** The picture of a catch, `size` pixels wide. */
export function pictureOf(id: CatchId, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = Math.round(size * PICTURE_HEIGHT_SHARE)
  const pen = canvas.getContext('2d')!
  if (isFish(id)) paintFish(pen, id, size)
  else paintJunk(pen, id, size)
  return canvas
}
