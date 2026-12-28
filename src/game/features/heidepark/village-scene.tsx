import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three'
import type { Vec } from '../../outdoors/builder'
import { night } from '../../outdoors/hour'
import { Crowd } from './crowd'
import { Embers, Fireworks, Water } from './effects'
import { MIDDLE } from './layout'
import type { Parts } from './parts'
import { site } from './rides-scene'
import type { Materials } from './rides-scene'
import {
  balloons,
  bunting,
  fishingDecks,
  fountains,
  furniture,
  gateTop,
  labelBoards,
  labelPicture,
  stalls,
  woodenHead,
} from './village'

function lettering({ boards, rows }: ReturnType<typeof labelBoards>) {
  const position: Array<number> = []
  const normal: Array<number> = []
  const uv: Array<number> = []
  const index: Array<number> = []
  boards.forEach(({ corners, row, out }, i) => {
    const [high, low] = [1 - row / rows, 1 - (row + 1) / rows]
    corners.forEach((corner, n) => {
      position.push(...corner)
      normal.push(...out)
      uv.push(n === 1 || n === 2 ? 1 : 0, n > 1 ? high : low)
    })
    const first = i * 4
    index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  return geometry
}

const STRIPS = [-240, -95, 25, 310]
const SEEN = { details: 130, sights: 480, perMetreUp: 5 }

export function Village({ materials }: { materials: Materials }) {
  const { groups, letters, ink } = useMemo(() => {
    const strips = STRIPS.slice(1).map((to, i) => {
      const from = STRIPS[i]
      const has = ({ x }: { x: number }) => x >= from && x < to
      return {
        from,
        to,
        within: SEEN.details,
        group: site(
          materials,
          (parts: Parts, bulbs: Array<Vec>) => {
            stalls(parts, bulbs, has)
            furniture(parts, has)
            fishingDecks(parts, has)
          },
          0.075,
        ),
      }
    })
    let letters: BufferGeometry | undefined
    const sights = site(
      materials,
      (parts: Parts, bulbs: Array<Vec>) => {
        gateTop(parts, bulbs)
        fountains(parts)
        bunting(parts, bulbs)
        balloons(parts)
        letters = lettering(labelBoards(parts))
      },
      0.075,
    )
    const all = { from: STRIPS[0], to: STRIPS[3], within: SEEN.sights }
    const map = new CanvasTexture(labelPicture())
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 8
    return {
      groups: [
        ...strips,
        { ...all, group: sights },
        { ...all, group: site(materials, woodenHead) },
      ],
      letters,
      ink: new MeshStandardMaterial({
        map,
        emissive: '#ffffff',
        emissiveMap: map,
        roughness: 0.6,
      }),
    }
  }, [materials])
  useFrame(({ camera }) => {
    const { x, y } = camera.position
    const eye = x - MIDDLE.x
    for (const { from, to, within, group } of groups)
      group.visible =
        Math.max(from - eye, eye - to) < within + y * SEEN.perMetreUp
    ink.emissiveIntensity = night.value * 0.55
  })
  return (
    <>
      {groups.map(({ group }, i) => (
        <primitive key={i} object={group} />
      ))}
      <mesh geometry={letters} material={ink} />
      <Crowd />
      <Water />
      <Embers />
      <Fireworks />
    </>
  )
}
