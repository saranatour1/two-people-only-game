import {
  CatmullRomCurve3,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import type { Look } from '../../../convex/lib/look'

type Kind = NonNullable<Look['glasses']>

/** Half the width and height of a lens, how round it is, and the frame. */
const FRAMES: Record<
  Kind,
  { w: number; h: number; round: number; wire: number; color: string }
> = {
  round: { w: 0.0225, h: 0.0215, round: 2, wire: 0.0009, color: '#9b7a45' },
  square: { w: 0.0255, h: 0.0185, round: 3.6, wire: 0.0017, color: '#1b1a1a' },
  sun: { w: 0.0275, h: 0.0215, round: 2.8, wire: 0.0018, color: '#141313' },
}

/** How far out and how far back the ears are. */
const EAR = { out: 0.072, back: 0.1 }

/** From the middle to each lens, with room for a nose in between. */
const lensAt = (kind: Kind, eyes: number) =>
  Math.max(eyes, FRAMES[kind].w + NOSE)
const NOSE = 0.0085

/** How far in front of the eyes the lenses clear a face made of `points`. */
export function clearance(kind: Kind, eyes: number, points: Array<Vector3>) {
  const { w, h } = FRAMES[kind]
  const at = lensAt(kind, eyes)
  let front = 0.02
  for (const { x, y, z } of points)
    if (Math.abs(Math.abs(x) - at) < w + 0.002 && Math.abs(y) < h + 0.002)
      front = Math.max(front, z + 0.002)
  // Hair in front of the face goes over the glasses.
  return Math.min(front, 0.036)
}

/** An oval that goes towards a rectangle as `round` goes up. */
function outline({ w, h, round }: (typeof FRAMES)[Kind]) {
  return Array.from({ length: 40 }, (_, index) => {
    const angle = (index / 40) * Math.PI * 2
    const bend = (part: number) =>
      Math.sign(part) * Math.abs(part) ** (2 / round)
    return new Vector3(bend(Math.cos(angle)) * w, bend(Math.sin(angle)) * h, 0)
  })
}

/**
 * Glasses in metres. They sit between the eyes and look along +z.
 * `eyes` is the distance from the middle to each eye.
 */
export function makeGlasses(kind: Kind, eyes: number) {
  const frame = FRAMES[kind]
  const { w, wire } = frame
  const apart = lensAt(kind, eyes)
  const metal = kind === 'round'
  const material = new MeshStandardMaterial({
    color: frame.color,
    metalness: metal ? 1 : 0,
    roughness: metal ? 0.3 : 0.35,
  })
  const lens = new MeshPhysicalMaterial({
    color: kind === 'sun' ? '#17191a' : '#ffffff',
    roughness: 0.04,
    transparent: true,
    opacity: kind === 'sun' ? 0.93 : 0.08,
    depthWrite: false,
  })
  const glasses = new Group()
  const wireAlong = (points: Array<Vector3>, closed = false) => {
    const curve = new CatmullRomCurve3(points, closed, 'centripetal')
    const mesh = new Mesh(
      new TubeGeometry(curve, points.length * 3, wire, 8, closed),
      material,
    )
    mesh.castShadow = true
    return mesh
  }
  const edge = outline(frame)
  for (const side of [-1, 1]) {
    const half = new Group()
    half.position.x = side * apart
    // Lenses follow the face round a little.
    half.rotation.y = side * 0.12
    half.add(wireAlong(edge, true))
    const pane = new Shape(edge.map(({ x, y }) => new Vector2(x, y)))
    half.add(new Mesh(new ShapeGeometry(pane), lens))
    const hinge = new Vector3(side * (apart + w), 0.006, -0.003)
    glasses.add(
      half,
      wireAlong([
        hinge,
        new Vector3(side * EAR.out, 0.007, -0.02),
        new Vector3(side * EAR.out, 0.004, -EAR.back + 0.02),
        new Vector3(side * (EAR.out - 0.002), -0.004, -EAR.back),
        new Vector3(side * (EAR.out - 0.004), -0.03, -EAR.back - 0.014),
      ]),
    )
  }
  const inner = apart - w
  glasses.add(
    wireAlong([
      new Vector3(-inner, 0.003, 0),
      new Vector3(0, 0.007, 0.0025),
      new Vector3(inner, 0.003, 0),
    ]),
  )
  return glasses
}
