import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ShapeUtils,
  Vector2,
} from 'three'

export type Vec = readonly [x: number, y: number, z: number]
export type Tint = readonly [r: number, g: number, b: number]

const color = new Color()
/** A hex colour as linear numbers, which is what vertex colours are. */
export function tint(hex: string, light = 1): Tint {
  color.set(hex)
  return [color.r * light, color.g * light, color.b * light]
}
export const shade = ([r, g, b]: Tint, light: number): Tint => [
  r * light,
  g * light,
  b * light,
]

const normalOf = (a: Vec, b: Vec, c: Vec): Vec => {
  const ux = b[0] - a[0]
  const uy = b[1] - a[1]
  const uz = b[2] - a[2]
  const vx = c[0] - a[0]
  const vy = c[1] - a[1]
  const vz = c[2] - a[2]
  const x = uy * vz - uz * vy
  const y = uz * vx - ux * vz
  const z = ux * vy - uy * vx
  const length = Math.hypot(x, y, z) || 1
  return [x / length, y / length, z / length]
}

/** Collects thousands of small faces into one mesh. */
export class Builder {
  private position: Array<number> = []
  private normal: Array<number> = []
  private uv: Array<number> = []
  private color: Array<number> = []
  private index: Array<number> = []
  /**
   * One extra number for each corner, from 0 to 1. Walls keep the height of
   * their roof in it and windows their own number; see materials.ts.
   */
  mark = 1

  /** A flat polygon with its corners counter-clockwise as seen from outside. */
  face(
    corners: ReadonlyArray<Vec>,
    paint: Tint,
    uv: (corner: Vec, index: number) => readonly [number, number] = () => [
      0, 0,
    ],
  ) {
    if (corners.length < 3) return
    const normal = normalOf(corners[0], corners[1], corners[2])
    const first = this.position.length / 3
    corners.forEach((corner, index) => {
      this.position.push(...corner)
      this.normal.push(...normal)
      this.uv.push(...uv(corner, index))
      this.color.push(...paint, this.mark)
    })
    for (let i = 2; i < corners.length; i++)
      this.index.push(first, first + i - 1, first + i)
  }

  /** The same, turned round if its front does not look the way of `out`. */
  facing(
    out: Vec,
    corners: ReadonlyArray<Vec>,
    paint: Tint,
    uv?: (corner: Vec, index: number) => readonly [number, number],
  ) {
    const [x, y, z] = normalOf(corners[0], corners[1], corners[2])
    const right = x * out[0] + y * out[1] + z * out[2] >= 0
    this.face(right ? corners : [...corners].reverse(), paint, uv)
  }

  /** A polygon that may have dents, seen from above. */
  plate(
    ring: ReadonlyArray<Vec>,
    paint: Tint,
    uv: (corner: Vec) => readonly [number, number],
  ) {
    const triangles = ShapeUtils.triangulateShape(
      ring.map(([x, , z]) => new Vector2(x, z)),
      [],
    )
    for (const [a, b, c] of triangles) {
      const up = normalOf(ring[a], ring[b], ring[c])[1] > 0
      this.face(
        up ? [ring[a], ring[b], ring[c]] : [ring[a], ring[c], ring[b]],
        paint,
        uv,
      )
    }
  }

  /** A box standing on `at`, turned around the vertical axis. */
  box(at: Vec, size: Vec, turn: number, paint: Tint, tile = 1) {
    const [w, h, d] = [size[0] / 2, size[1], size[2] / 2]
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)
    const p = (x: number, y: number, z: number): Vec => [
      at[0] + x * cos + z * sin,
      at[1] + y,
      at[2] - x * sin + z * cos,
    ]
    const side = (a: Vec, b: Vec, width: number) =>
      this.face(
        [a, b, [b[0], at[1] + h, b[2]], [a[0], at[1] + h, a[2]]],
        paint,
        (_, index) => [
          index === 1 || index === 2 ? width / tile : 0,
          index > 1 ? h / tile : 0,
        ],
      )
    side(p(-w, 0, d), p(w, 0, d), size[0])
    side(p(w, 0, d), p(w, 0, -d), size[2])
    side(p(w, 0, -d), p(-w, 0, -d), size[0])
    side(p(-w, 0, -d), p(-w, 0, d), size[2])
    this.face(
      [p(-w, h, d), p(w, h, d), p(w, h, -d), p(-w, h, -d)],
      paint,
      (_, index) => [
        index === 1 || index === 2 ? size[0] / tile : 0,
        index > 1 ? size[2] / tile : 0,
      ],
    )
    this.face([p(-w, 0, -d), p(w, 0, -d), p(w, 0, d), p(-w, 0, d)], paint)
  }

  /** A thin bar from one point to another. */
  bar(from: Vec, to: Vec, width: number, paint: Tint) {
    const dx = to[0] - from[0]
    const dy = to[1] - from[1]
    const dz = to[2] - from[2]
    const length = Math.hypot(dx, dy, dz) || 1
    const flat = Math.hypot(dx, dz)
    const side: Vec = flat > 0.001 ? [-dz / flat, 0, dx / flat] : [1, 0, 0]
    const up: Vec =
      flat > 0.001
        ? [
            (-dx * dy) / (flat * length),
            flat / length,
            (-dz * dy) / (flat * length),
          ]
        : [0, 0, 1]
    const w = width / 2
    const p = (end: Vec, s: number, u: number): Vec => [
      end[0] + (side[0] * s + up[0] * u) * w,
      end[1] + (side[1] * s + up[1] * u) * w,
      end[2] + (side[2] * s + up[2] * u) * w,
    ]
    const around = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const
    around.forEach(([s, u], index) => {
      const [t, v] = around[(index + 1) % 4]
      const corners = [p(from, s, u), p(from, t, v), p(to, t, v), p(to, s, u)]
      const out = normalOf(corners[0], corners[1], corners[2])
      const mid = [(s + t) / 2, (u + v) / 2]
      const outward =
        out[0] * (side[0] * mid[0] + up[0] * mid[1]) +
        out[1] * (side[1] * mid[0] + up[1] * mid[1]) +
        out[2] * (side[2] * mid[0] + up[2] * mid[1])
      this.face(outward > 0 ? corners : corners.reverse(), paint)
    })
  }

  /** A round bar, or a part of its circle: 0 is sideways and 0.25 is up. */
  pipe(
    from: Vec,
    to: Vec,
    radius: number | readonly [number, number],
    paint: Tint,
    { sides = 6, arc = [0, 1] as readonly [number, number] } = {},
  ) {
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
    const length = Math.hypot(...d) || 1
    const flat = Math.hypot(d[0], d[2])
    const side: Vec = flat > 0.001 ? [-d[2] / flat, 0, d[0] / flat] : [1, 0, 0]
    const up: Vec =
      flat > 0.001
        ? [
            (-d[0] * d[1]) / (flat * length),
            flat / length,
            (-d[2] * d[1]) / (flat * length),
          ]
        : [0, 0, Math.sign(d[1])]
    const [r0, r1] = typeof radius === 'number' ? [radius, radius] : radius
    const first = this.position.length / 3
    for (let i = 0; i <= sides; i++) {
      const angle = (arc[0] + ((arc[1] - arc[0]) * i) / sides) * Math.PI * 2
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      const n: Vec = [
        side[0] * c + up[0] * s,
        side[1] * c + up[1] * s,
        side[2] * c + up[2] * s,
      ]
      for (const [end, r] of [
        [from, r0],
        [to, r1],
      ] as const) {
        this.position.push(
          end[0] + n[0] * r,
          end[1] + n[1] * r,
          end[2] + n[2] * r,
        )
        this.normal.push(...n)
        this.uv.push(end === from ? 0 : length, angle * r)
        this.color.push(...paint, this.mark)
      }
      if (i === sides) continue
      const a = first + i * 2
      this.index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
  }

  get empty() {
    return this.index.length === 0
  }

  /**
   * All of it as one shape. This can be done once, because the lists are emptied:
   * those of the whole town together are 250 MB.
   */
  geometry() {
    const geometry = new BufferGeometry()
    const attribute = (values: Array<number>, size: number) =>
      new BufferAttribute(new Float32Array(values), size)
    geometry.setAttribute('position', attribute(this.position, 3))
    geometry.setAttribute(
      'normal',
      new BufferAttribute(
        Int8Array.from(this.normal, (value) => Math.round(value * 127)),
        3,
        true,
      ),
    )
    geometry.setAttribute('uv', attribute(this.uv, 2))
    geometry.setAttribute(
      'color',
      new BufferAttribute(
        Uint8Array.from(this.color, (value) =>
          Math.round(Math.min(1, Math.max(0, value)) * 255),
        ),
        4,
        true,
      ),
    )
    geometry.setIndex(this.index)
    geometry.computeBoundingSphere()
    this.position = []
    this.normal = []
    this.uv = []
    this.color = []
    this.index = []
    return geometry
  }
}
