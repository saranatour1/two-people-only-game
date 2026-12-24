import { asset } from '~/assets'
import { useLoader, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import {
  CanvasTexture,
  Color,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import type { Texture } from 'three'
import { PictureLoader } from '../world/pictures'
import { Blocks } from '../world/blocks'
import { freeCopyOnceUploaded } from '../world/hand-over'
import { SIGNS, build } from './houses'
import { hangLanterns, shopLight } from './lanterns'
import { spots, weathered, windowGlass } from './materials'
import { underSnow } from './snow'
import { newParts } from './wall'
import type { Parts } from './wall'
import { night } from './hour'
import { buildLandmarks, letterings, storeLamps } from './landmarks'
import type { Lettering } from './landmarks'
import { LampLight } from './night'
import { FRONT_DOOR, WALKING_LIMITS, SUPERMARKET_NAME } from './places'
import { once } from './town'
import type { Building, Town } from './town'

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

function signSheet() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const pen = canvas.getContext('2d')!
  const looks = [
    ['#26302e', '#f3e9d2'],
    ['#ece5d6', '#3a2c22'],
    ['#3b2a22', '#efd9a8'],
    ['#dfe3dc', '#23443d'],
  ]
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  SIGNS.forEach((name, index) => {
    const [board, ink] = looks[index % 4]
    const x = (index % 2) * 512
    const y = Math.floor(index / 2) * 64
    pen.fillStyle = board
    pen.fillRect(x, y, 512, 64)
    pen.fillStyle = ink
    pen.font = `600 44px ${FONT}`
    pen.fillText(name, x + 256, y + 34, 480)
  })
  return finish(canvas)
}

function finish(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function letters({ text, at, turn, size }: Lettering) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.round((1024 * size[1]) / size[0])
  const pen = canvas.getContext('2d')!
  const { height } = canvas
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  const write = (words: string, paint: string, tall: number, weight = 700) => {
    pen.font = `${weight} ${height * tall}px ${FONT}`
    pen.fillStyle = paint
    pen.fillText(words, 512, height * 0.53, 1000)
  }
  if (text === 'market') write(SUPERMARKET_NAME, '#cc1820', 0.98, 900)
  else if (text === 'station') {
    pen.fillStyle = '#1c2f6b'
    pen.fillRect(0, 0, 1024, height)
    write('Soltau (Han)', '#ffffff', 0.56, 600)
  } else {
    pen.letterSpacing = '40px'
    write(text === 'museum' ? 'MUSEUM' : 'SPIEL', '#d9b56a', 0.8)
  }
  const map = finish(canvas)
  const lit = text === 'market' || text === 'station'
  const mesh = new Mesh(
    new PlaneGeometry(...size),
    new MeshStandardMaterial({
      map,
      transparent: true,
      alphaTest: 0.4,
      roughness: 0.6,
      side: lit ? 2 : 0,
      forceSinglePass: true,
      emissive: new Color(lit ? '#ffffff' : '#000000'),
      emissiveMap: lit ? map : null,
    }),
  )
  if (lit)
    mesh.onBeforeRender = () => {
      mesh.material.emissiveIntensity =
        (text === 'market' ? 0.15 : 0) + night.value
    }
  mesh.position.set(...at)
  mesh.rotation.y = turn
  mesh.castShadow = text === 'market'
  return mesh
}

const NEAR = 128
const FAR = 640

const special = (town: Town) =>
  new Map<Building | undefined, Parameters<typeof build>[4]>([
    [
      town.inBuilding(FRONT_DOOR.x + 3, FRONT_DOOR.z - 3),
      { wall: 'brick', floors: 3, shop: false, pitch: 1 },
    ],
    [
      town.inBuilding(-28, 55),
      { wall: 'timber', floors: 2, sign: 0, shop: true },
    ],
    [town.inBuilding(44, 14), { wall: 'brick', floors: 4, shop: false }],
  ])

function meshesFor(town: Town) {
  const quarters = new Map<string, Parts>()
  const landmarkParts = newParts()
  quarters.set('landmarks', landmarkParts)
  const { done, museum } = buildLandmarks(landmarkParts, town)
  const looks = special(town)
  for (const building of town.buildings) {
    if (done.has(building)) continue
    const [x, z] = building.centre
    const inside = (room: number) =>
      x > WALKING_LIMITS.minX - room &&
      x < WALKING_LIMITS.maxX + room &&
      z > WALKING_LIMITS.minZ - room &&
      z < WALKING_LIMITS.maxZ + room
    const near = inside(30)
    const detail =
      near && (building.streets.length > 0 || looks.has(building))
        ? 'street'
        : inside(260)
          ? 'near'
          : 'far'
    const cell = near ? NEAR : FAR
    const key = `${near}:${Math.floor(x / cell)}:${Math.floor(z / cell)}`
    let quarter = quarters.get(key)
    if (!quarter) quarters.set(key, (quarter = newParts()))
    build(quarter, town, building, detail, looks.get(building))
  }
  const lanterns = newParts()
  quarters.set('lanterns', lanterns)
  const lamps = [...hangLanterns(lanterns, town), ...storeLamps()]
  return {
    quarters: [...quarters.values()],
    museum,
    lamps,
    spills: shopLight(town),
  }
}

const scan = (texture: Texture, colour = false) => {
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  if (colour) texture.colorSpace = SRGBColorSpace
  return texture
}

let onlyCanvasWithTown: HTMLCanvasElement | null = null

function useReloadWhenTownIsLost() {
  const canvas = useThree((state) => state.gl.domElement)
  useEffect(() => {
    const isOnOtherCanvas =
      onlyCanvasWithTown !== null && onlyCanvasWithTown !== canvas
    if (isOnOtherCanvas) return location.reload()
    onlyCanvasWithTown = canvas
    const reload = () => location.reload()
    canvas.addEventListener('webglcontextrestored', reload)
    return () => canvas.removeEventListener('webglcontextrestored', reload)
  }, [canvas])
}

export function Quarters({ town }: { town: Town }) {
  const twigs = useLoader(PictureLoader, asset('/soltau/twigs.webp'))
  const maps = useLoader(
    PictureLoader,
    ['brick', 'plaster', 'roof-tiles', 'oak'].flatMap((name) =>
      ['color', 'normal', 'arm'].map((kind) =>
        asset(`/textures/${name}-${kind}.webp`),
      ),
    ),
  )
  const { meshes, lamps, spills } = once(town, 'quarters', () => {
    const grain = spots()
    const surface = (
      kind: Parameters<typeof weathered>[0],
      first: number,
      light: number,
    ) =>
      weathered(kind, grain, {
        light,
        scans: [
          scan(maps[first], true),
          scan(maps[first + 1]),
          scan(maps[first + 2]),
        ],
      })
    const trim = weathered('trim', grain, {})
    const materials = {
      brick: surface('brick', 0, 1.65),
      plaster: surface('plaster', 3, 1.05),
      roof: surface('roof', 6, 1.2),
      wood: surface('wood', 9, 1.1),
      trim,
      detail: trim,
      glass: windowGlass(grain),
      signs: new MeshStandardMaterial({ map: signSheet(), roughness: 0.6 }),
    }
    twigs.colorSpace = SRGBColorSpace
    const creeper = underSnow(
      new MeshStandardMaterial({
        vertexColors: true,
        color: new Color(5.5, 2.6, 2.6),
        map: twigs,
        alphaTest: 0.4,
        roughness: 0.9,
      }),
    )
    const { quarters, museum, lamps, spills } = meshesFor(town)
    const all = { ...materials, creeper }
    const built = (Object.keys(all) as Array<keyof Parts>).flatMap((name) => {
      const pieces = quarters
        .filter((parts) => !parts[name].empty)
        .map((parts) => parts[name].geometry())
      if (!pieces.length) return []
      const mesh = new Blocks(pieces, all[name])
      const { attributes, index } = mesh.geometry
      for (const numbers of [...Object.values(attributes), index!])
        freeCopyOnceUploaded(numbers)
      mesh.castShadow = !['glass', 'signs', 'detail'].includes(name)
      mesh.receiveShadow = true
      return [mesh]
    })
    return {
      meshes: [...built, ...letterings(museum).map(letters)],
      lamps,
      spills,
    }
  })
  useReloadWhenTownIsLost()
  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      <LampLight lamps={lamps} spills={spills} />
    </>
  )
}
