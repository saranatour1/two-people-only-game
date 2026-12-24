import { chance } from './town'

/** The shape of a leafy tree: a trunk, a few limbs, and cards of real twigs. */
import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const UP = new Vector3(0, 1, 0)

function limb(
  from: Vector3,
  to: Vector3,
  thick: number,
  thin: number,
  sides = 7,
) {
  const way = to.clone().sub(from)
  const length = way.length()
  const piece = new CylinderGeometry(thin, thick, length, sides, 1, true)
  piece.translate(0, length / 2, 0)
  piece.applyMatrix4(
    new Matrix4().compose(
      from,
      new Quaternion().setFromUnitVectors(UP, way.normalize()),
      new Vector3(1, 1, 1),
    ),
  )
  return piece
}

/** How many clumps make a crown. The leaves go round them, one for each. */
export const CLUMPS_IN_CROWN = 22

/** About 10 m tall. `cards` sets how dense the crown is. */
export function treeShape(seed: number, cards: number) {
  const random = (index: number, salt: number) => chance(index, seed, salt)
  const fork = new Vector3(0.1, 2.9, 0)
  const wood = [limb(new Vector3(0, -0.2, 0), fork, 0.27, 0.19)]
  const centre = new Vector3(0, 6.4, 0)
  const lobes = Array.from({ length: CLUMPS_IN_CROWN }, (_, index) => {
    const y = 1 - (2 * (index + 0.5)) / CLUMPS_IN_CROWN
    const angle = index * 2.39996 + seed
    const flat = Math.sqrt(1 - y * y)
    const reach = 0.72 + random(index, 1) * 0.42
    return new Vector3(
      Math.cos(angle) * flat * 2.75 * reach,
      6.4 + y * 2.9 * reach,
      Math.sin(angle) * flat * 2.75 * reach,
    )
  })
  lobes.forEach((lobe, index) => {
    if (index % 3 === 0 && lobe.y > 3.8) {
      const knee = fork
        .clone()
        .lerp(lobe, 0.5)
        .add(new Vector3(0, 0.4, 0))
      wood.push(limb(fork, knee, 0.12, 0.075), limb(knee, lobe, 0.075, 0.025))
    }
  })
  wood.push(limb(fork, new Vector3(0, 8.2, 0.1), 0.17, 0.04))
  // Leaves hide these. In winter they are all there is to see of the crown.
  lobes.forEach((lobe, index) => {
    const root = new Vector3(0, 3.4 + (lobe.y - 3.4) * 0.45, 0.04)
    const elbow = root
      .clone()
      .lerp(lobe, 0.55)
      .add(new Vector3(0, 0.25, 0))
    wood.push(
      limb(root, elbow, 0.055, 0.04, 4),
      limb(elbow, lobe, 0.04, 0.018, 4),
    )
    for (let twig = 0; twig < 7; twig++) {
      const from = elbow.clone().lerp(lobe, 0.15 + twig * 0.14)
      const to = new Vector3(
        random(index * 9 + twig, 11) - 0.5,
        random(index * 9 + twig, 12) * 0.75 - 0.05,
        random(index * 9 + twig, 13) - 0.5,
      )
        .multiplyScalar(1.9)
        .add(from)
      const middle = from
        .clone()
        .lerp(to, 0.5)
        .add(new Vector3(0, 0.12, 0))
      wood.push(
        limb(from, middle, 0.019, 0.013, 3),
        limb(middle, to, 0.013, 0.005, 3),
      )
    }
  })
  const trunk = mergeGeometries(wood)

  const position: Array<number> = []
  const normal: Array<number> = []
  const uv: Array<number> = []
  const color: Array<number> = []
  const index: Array<number> = []
  const spin = new Quaternion()
  for (let i = 0; i < cards; i++) {
    const lobe = lobes[i % lobes.length]
    const offset = new Vector3(
      random(i, 2) - 0.5,
      random(i, 3) - 0.5,
      random(i, 4) - 0.5,
    ).multiplyScalar(1.9)
    const middle = lobe.clone().add(offset)
    const out = middle.clone().sub(centre).normalize()
    spin
      .set(
        random(i, 5) - 0.5,
        random(i, 6) - 0.5,
        random(i, 7) - 0.5,
        random(i, 8) - 0.5,
      )
      .normalize()
    const size = 0.58 + random(i, 9) * 0.42
    const depth = middle.distanceTo(centre) / 3.4
    const light =
      (0.42 + 0.42 * Math.min(1, depth)) * (0.8 + ((middle.y - 3.4) / 6) * 0.38)
    const first = position.length / 3
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const corner = new Vector3(a * size, b * size, 0).applyQuaternion(spin)
      const at = corner.clone().add(middle)
      const bend = out.clone().multiplyScalar(2).add(corner).normalize()
      position.push(at.x, at.y, at.z)
      normal.push(bend.x, bend.y, bend.z)
      uv.push((a + 1) / 2, (b + 1) / 2)
      color.push(light, light * (0.97 + random(i, 10) * 0.1), light * 0.9)
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const crown = new BufferGeometry()
  const put = (name: string, values: Array<number>, size: number) =>
    crown.setAttribute(
      name,
      new BufferAttribute(new Float32Array(values), size),
    )
  put('position', position, 3)
  put('normal', normal, 3)
  put('uv', uv, 2)
  put('color', color, 3)
  crown.setIndex(index)
  return { trunk, crown }
}
