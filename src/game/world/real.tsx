import { asset } from '~/assets'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import type { ThreeElements } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  Box3,
  DataTexture,
  DefaultLoadingManager,
  EquirectangularReflectionMapping,
  FrontSide,
  MathUtils,
  MeshPhysicalMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import type { Mesh, Object3D, Texture } from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { PictureLoader, PicturesInside } from './pictures'
import { fromPack } from '../packs'
import { lightFile, modelFile, scanFiles } from '../packs/files'
import { countFiles } from '../progress'
import { daylight } from './daylight'

countFiles(DefaultLoadingManager)

class ModelLoader extends GLTFLoader {
  load(...[url, onLoad, onProgress, onError]: Parameters<GLTFLoader['load']>) {
    fromPack(this.manager, url, (from, done) =>
      super.load(
        from,
        (model) => {
          done()
          onLoad(model)
        },
        onProgress,
        (problem) => {
          done()
          onError?.(problem)
        },
      ),
    )
  }
}

class LightLoader extends HDRLoader {
  load(...[url, onLoad, onProgress, onError]: Parameters<HDRLoader['load']>) {
    fromPack(this.manager, url, (from, done) =>
      super.load(
        from,
        (light, data) => {
          done()
          onLoad?.(light, data)
        },
        onProgress,
        (problem) => {
          done()
          onError?.(problem)
        },
      ),
    )
    return new DataTexture()
  }
}

const unpack = (loader: GLTFLoader) => {
  loader.setMeshoptDecoder(MeshoptDecoder)
  loader.register((parser) => new PicturesInside(parser))
}
const modelUrl = (name: string) => asset(modelFile(name))

const CLEAR_OPACITY: Record<string, number> = {
  wall_clock_glass: 0.12,
  wine_bottles_01_glass_orange: 0.4,
}
const WINE = 0.3

function simplify(scene: Object3D) {
  scene.traverse((part) => {
    const { material } = part as Mesh
    if (!(material instanceof MeshPhysicalMaterial) || !material.transmission)
      return
    material.transmission = 0
    material.opacity = CLEAR_OPACITY[material.name] ?? WINE
    material.transparent = true
    material.depthWrite = false
    material.side = FrontSide
  })
}

export function useModel(name: string) {
  const model = useLoader(ModelLoader, modelUrl(name), unpack)
  useMemo(() => simplify(model.scene), [model])
  return model
}

export function castShadows(object: Object3D) {
  object.traverse((part) => {
    if (!(part as Mesh).isMesh) return
    part.castShadow = true
    part.receiveShadow = true
  })
  return object
}

export function Model({
  name,
  at,
  turn = 0,
  only,
  ...rest
}: Omit<ThreeElements['group'], 'name'> & {
  name: string
  at?: [number, number, number]
  turn?: number
  only?: string
}) {
  const { scene } = useModel(name)
  const copy = useMemo(() => {
    const found = only ? scene.getObjectByName(only) : undefined
    const object = castShadows((found ?? scene).clone())
    if (!found) return object
    const { min, max } = new Box3().setFromObject(object)
    object.position.x -= (min.x + max.x) / 2
    object.position.y -= min.y
    object.position.z -= (min.z + max.z) / 2
    return object
  }, [scene, only])
  return (
    <group position={at} rotation={[0, turn, 0]} {...rest}>
      <primitive object={copy} />
    </group>
  )
}

const SCAN_REPEATS_EVERY_M = {
  parquet: 1.6,
  plaster: 1.5,
  'floor-tiles': 1.2,
  'wall-tiles': 1.2,
  oak: 1.2,
  linen: 0.35,
  teddy: 0.6,
  stone: 1.8,
} as const
export type Scan = keyof typeof SCAN_REPEATS_EVERY_M
const PARQUET_ROUGHNESS: { [scan in Scan]?: number } = { parquet: 3 }

function repeatPerMetre(textures: Array<Texture>, metres: number) {
  for (const texture of textures) {
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.repeat.setScalar(1 / metres)
    texture.anisotropy = 8
  }
}

const scanUrls = (scan: Scan) => scanFiles(scan).map(asset)

export function preload(
  models: ReadonlyArray<string>,
  scans: ReadonlyArray<Scan>,
  pictures: ReadonlyArray<string> = [],
) {
  for (const name of models)
    useLoader.preload(ModelLoader, modelUrl(name), unpack)
  for (const scan of scans) useLoader.preload(PictureLoader, scanUrls(scan))
  for (const url of pictures) useLoader.preload(PictureLoader, url)
}

const lightUrl = (name: string) => asset(lightFile(name))
export const preloadLight = (name: string) =>
  useLoader.preload(LightLoader, lightUrl(name))

export function Scanned({
  scan,
  metres = SCAN_REPEATS_EVERY_M[scan],
  ...rest
}: ThreeElements['meshStandardMaterial'] & { scan: Scan; metres?: number }) {
  const [map, normalMap, arm] = useLoader(PictureLoader, scanUrls(scan))
  useMemo(() => {
    map.colorSpace = SRGBColorSpace
    repeatPerMetre([map, normalMap, arm], metres)
  }, [map, normalMap, arm, metres])
  return (
    <meshStandardMaterial
      map={map}
      normalMap={normalMap}
      roughnessMap={arm}
      roughness={PARQUET_ROUGHNESS[scan] ?? 1}
      {...rest}
    />
  )
}

export function PlaceLight({
  name,
  intensity,
  dark = intensity,
}: {
  name: string
  intensity: number
  dark?: number
}) {
  const scene = useThree((state) => state.scene)
  const light = useLoader(LightLoader, lightUrl(name))
  useEffect(() => {
    light.mapping = EquirectangularReflectionMapping
    scene.environment = light
    return () => {
      scene.environment = null
    }
  }, [scene, light])
  useFrame(() => {
    scene.environmentIntensity = MathUtils.lerp(
      intensity,
      dark,
      daylight().dark,
    )
  })
  return null
}
