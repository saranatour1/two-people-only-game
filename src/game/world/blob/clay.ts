import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Euler,
  Quaternion,
  Uint16BufferAttribute,
  Vector3,
} from 'three'

/** Which color a corner takes. The last ones are shades of the first ones. */
export type Slot =
  | 'skin'
  /** Whatever grows on their head or sits on it, and a hairstyle. */
  | 'hair'
  | 'locks'
  | 'accent'
  | 'top'
  | 'bottom'
  | 'shoes'
  | 'stripe'
  | 'ink'
/** Up to four bones and how much each of them pulls. */
export type Pull = ReadonlyArray<readonly [bone: string, share: number]>

type Point = readonly [number, number, number]
export type Round = {
  at: Point
  /** Half its width and its thickness, in metres. */
  w: number
  d?: number
  slot?: Slot
  pull?: Pull
}

const AROUND = 20

/** Collects simple shapes into one mesh that hangs on the bones. */
export class Clay {
  readonly slots: Array<Slot> = []
  private at: Array<number> = []
  private uv: Array<number> = []
  private pulls: Array<Pull> = []
  private faces: Array<number> = []

  private corner(point: Vector3, u: number, v: number, slot: Slot, pull: Pull) {
    this.at.push(point.x, point.y, point.z)
    this.uv.push(u, v)
    this.slots.push(slot)
    this.pulls.push(pull)
  }

  /** Joins rows of corners, each of them running once around. */
  private weave(first: number, rows: number, around: number) {
    const row = around + 1
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < around; j++) {
        const a = first + i * row + j
        this.faces.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
      }
  }

  /** A sausage through `rounds`, closed and rounded off at both ends. */
  tube(given: ReadonlyArray<Round>, slot: Slot, pull: Pull, around = AROUND) {
    const rounds =
      given.length > 2 && given.length < 8 ? softened(given) : given
    const points = rounds.map(({ at }) => new Vector3(...at))
    const ends = [
      points[1].clone().sub(points[0]).normalize(),
      points.at(-1)!.clone().sub(points.at(-2)!).normalize(),
    ]
    const list = rounds.map((round, index) => ({
      ...round,
      point: points[index],
    }))
    // Smaller and smaller rounds make each end blunt instead of flat.
    const cap = (index: number, sign: number) =>
      [0.35, 0.65, 0.88, 1].map((far) => {
        const { w, d = w } = list[index]
        const share = Math.sqrt(1 - far ** 2)
        return {
          ...list[index],
          w: w * share,
          d: d * share,
          point: points[index]
            .clone()
            .addScaledVector(
              ends[index ? 1 : 0],
              sign * Math.min(w, d) * 0.62 * far,
            ),
        }
      })
    const all = [...cap(0, -1).reverse(), ...list, ...cap(list.length - 1, 1)]
    const first = this.slots.length
    // Straight up, the width goes to the side and the thickness to the front.
    const front = new Vector3(0, 0, 1)
    const side = new Vector3()
    let along = 0
    all.forEach(({ point, w, d = w, ...own }, index) => {
      const before = all[Math.max(0, index - 1)].point
      const after = all[Math.min(all.length - 1, index + 1)].point
      const way = after.clone().sub(before).normalize()
      // From there on it turns as little as it can, so that nothing twists.
      if (index) side.addScaledVector(way, -side.dot(way))
      else side.crossVectors(way, front)
      if (side.lengthSq() < 0.01) side.set(1, 0, 0)
      side.normalize()
      const ahead = new Vector3().crossVectors(side, way).normalize()
      along += point.distanceTo(before)
      for (let j = 0; j <= around; j++) {
        const angle = (j / around) * Math.PI * 2
        this.corner(
          point
            .clone()
            .addScaledVector(side, Math.cos(angle) * w)
            .addScaledVector(ahead, -Math.sin(angle) * d),
          (j / around) * 0.6,
          along * 1.6,
          own.slot ?? slot,
          own.pull ?? pull,
        )
      }
    })
    this.weave(first, all.length, around)
  }

  /** An egg, turned any way. */
  ball(
    middle: Point,
    radii: Point,
    slot: Slot,
    pull: Pull,
    turn: Point = [0, 0, 0],
  ) {
    const first = this.slots.length
    const rows = 12
    const turned = new Quaternion().setFromEuler(new Euler(...turn))
    for (let i = 0; i < rows; i++) {
      const up = Math.PI * (i / (rows - 1) - 0.5)
      for (let j = 0; j <= AROUND; j++) {
        const angle = (j / AROUND) * Math.PI * 2
        const point = new Vector3(
          Math.cos(up) * Math.cos(angle) * radii[0],
          Math.sin(up) * radii[1],
          -Math.cos(up) * Math.sin(angle) * radii[2],
        )
        this.corner(
          point.applyQuaternion(turned).add(new Vector3(...middle)),
          (j / AROUND) * 0.6,
          (i / rows) * 0.5,
          slot,
          pull,
        )
      }
    }
    this.weave(first, rows, AROUND)
  }

  /** One wide turned shape, where `corner` says how each part of it goes. */
  turned(
    rows: number,
    around: number,
    corner: (
      up: number,
      angle: number,
    ) => { at: Vector3; u: number; v: number; pull: Pull },
    slot: Slot = 'skin',
  ) {
    const first = this.slots.length
    for (let i = 0; i < rows; i++)
      for (let j = 0; j <= around; j++) {
        // Starts and ends at the back, so that the seam is never in the face.
        const angle = (j / around) * Math.PI * 2 - Math.PI
        const { at, u, v, pull } = corner(i / (rows - 1), angle)
        this.corner(at, u, v, slot, pull)
      }
    this.weave(first, rows, around)
  }

  geometry(boneAt: (name: string) => number) {
    const geometry = new BufferGeometry()
    const at = new Float32Array(this.at)
    geometry.setAttribute('position', new BufferAttribute(at, 3))
    geometry.setAttribute(
      'uv',
      new BufferAttribute(new Float32Array(this.uv), 2),
    )
    const [bones, shares]: [Array<number>, Array<number>] = [[], []]
    for (const pull of this.pulls)
      for (let i = 0; i < 4; i++) {
        const [bone, share] = pull[i] ?? [null, 0]
        bones.push(bone ? boneAt(bone) : 0)
        shares.push(share)
      }
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(bones, 4))
    geometry.setAttribute(
      'skinWeight',
      new BufferAttribute(new Float32Array(shares), 4),
    )
    geometry.setIndex(this.faces)
    geometry.computeVertexNormals()
    return smoothed(geometry)
  }
}

/** The same shape with more rounds, for bends without corners. */
function softened(rounds: ReadonlyArray<Round>): Array<Round> {
  const curve = new CatmullRomCurve3(
    rounds.map(({ at }) => new Vector3(...at)),
    false,
    'centripetal',
  )
  const steps = 4
  const sizes = (index: number) => {
    const { w, d = w } = rounds[Math.min(rounds.length - 1, Math.max(0, index))]
    return [w, d]
  }
  return Array.from({ length: (rounds.length - 1) * steps + 1 }, (_, i) => {
    const index = Math.floor(i / steps)
    const t = (i % steps) / steps
    const [w, d] = [0, 1].map((which) => {
      const [a, b, c, e] = [-1, 0, 1, 2].map((off) => sizes(index + off)[which])
      const bent =
        b +
        0.5 *
          t *
          (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a)))
      return Math.max(0.001, bent)
    })
    return {
      ...rounds[t < 0.5 ? index : index + 1],
      at: curve.getPoint(i / ((rounds.length - 1) * steps)).toArray() as [
        number,
        number,
        number,
      ],
      w,
      d,
    }
  })
}

/** Corners in the same place face the same way, so that no seam shows. */
function smoothed(geometry: BufferGeometry) {
  const { position, normal } = geometry.attributes
  const sums = new Map<string, Vector3>()
  const keys = Array.from({ length: position.count }, (_, i) =>
    [position.getX(i), position.getY(i), position.getZ(i)]
      .map((part) => Math.round(part * 5000))
      .join(),
  )
  const one = new Vector3()
  keys.forEach((key, i) => {
    const sum = sums.get(key) ?? new Vector3()
    sums.set(key, sum.add(one.fromBufferAttribute(normal, i)))
  })
  sums.forEach((sum) => sum.normalize())
  keys.forEach((key, i) => {
    const { x, y, z } = sums.get(key)!
    normal.setXYZ(i, x, y, z)
  })
  return geometry
}
