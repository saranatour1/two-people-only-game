import type { Builder, Tint, Vec } from './builder'
import type { Point } from './town'

/** A grid that lies along a building: u along it, v to its right. */
export class Frame {
  readonly turn: number
  private readonly cos: number
  private readonly sin: number
  private readonly from: Point
  constructor(from: Point, towards: Point) {
    this.from = from
    const angle = Math.atan2(towards[1] - from[1], towards[0] - from[0])
    this.cos = Math.cos(angle)
    this.sin = Math.sin(angle)
    this.turn = -angle
  }
  at(u: number, v: number): Point {
    return [
      this.from[0] + u * this.cos - v * this.sin,
      this.from[1] + u * this.sin + v * this.cos,
    ]
  }
  up(u: number, y: number, v: number): Vec {
    const [x, z] = this.at(u, v)
    return [x, y, z]
  }
  box(into: Builder, [u, y, v]: Vec, size: Vec, paint: Tint, turn = 0) {
    into.box(this.up(u, y, v), size, this.turn + turn, paint)
  }
}

/** The four corners of a rectangle, walked the way outlines are. */
export const rectangle = (
  frame: Frame,
  [u0, u1]: readonly [number, number],
  [v0, v1]: readonly [number, number],
): Array<Point> => [
  frame.at(u0, v0),
  frame.at(u1, v0),
  frame.at(u1, v1),
  frame.at(u0, v1),
]
