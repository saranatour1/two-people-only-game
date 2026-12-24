import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import {
  DepthTexture,
  LessEqualCompare,
  LinearFilter,
  RedFormat,
  UnsignedShortType,
  WebGLRenderTarget,
} from 'three'
import type { DirectionalLight, Mesh, WebGLRenderer } from 'three'
import { isDue } from './pace'
import { sorter } from './still'

const REFRESH_EVERY_S = 3

const without = (meshes: ReadonlyArray<Mesh>, draw: () => void) => {
  for (const mesh of meshes) mesh.castShadow = false
  draw()
  for (const mesh of meshes) mesh.castShadow = true
}

const aimOf = ({ matrixWorld, target, shadow }: DirectionalLight) => {
  const { left, right, top, bottom } = shadow.camera
  return [
    ...matrixWorld.elements.slice(12, 15),
    ...target.matrixWorld.elements.slice(12, 15),
    ...[left, right, top, bottom],
  ].join()
}

function shadowPicture({ x, y }: { x: number; y: number }) {
  const depthTexture = new DepthTexture(x, y, UnsignedShortType)
  depthTexture.compareFunction = LessEqualCompare
  depthTexture.minFilter = depthTexture.magFilter = LinearFilter
  return new WebGLRenderTarget(x, y, { format: RedFormat, depthTexture })
}

function keepShadows(gl: WebGLRenderer) {
  const { shadowMap } = gl
  const drawAll = shadowMap.render
  const sort = sorter()
  let kept: DirectionalLight['shadow']['map'] = null
  let lit: DirectionalLight['shadow'] | null = null
  let aim = ''
  let keptAt = -Infinity
  let isStale = true
  let wasNew = false
  let hadMoving = false

  shadowMap.render = (lights, scene, camera) => {
    if (!shadowMap.autoUpdate && !shadowMap.needsUpdate) return
    const draw = () => {
      shadowMap.needsUpdate = true
      drawAll.call(shadowMap, lights, scene, camera)
    }
    const light = lights[0] as DirectionalLight | undefined
    if (lights.length !== 1 || !light?.isDirectionalLight) {
      isStale = true
      return draw()
    }
    const { shadow } = light
    lit = shadow
    const now = performance.now() / 1_000
    const { moving, still, changed } = sort(scene, now)
    const newAim = aimOf(light)
    const isNew = changed || newAim !== aim || !shadow.map
    shadow.map ??= shadowPicture(shadow.mapSize)
    aim = newAim
    isStale ||= isNew || now - keptAt > REFRESH_EVERY_S
    if (isNew && wasNew) {
      hadMoving = true
      return draw()
    }
    wasNew = isNew
    if (isStale) {
      const { map } = shadow
      if (kept && map?.width !== kept.width) {
        kept.dispose()
        kept = null
      }
      shadow.map = kept ?? shadowPicture(shadow.mapSize)
      without(moving, draw)
      kept = shadow.map
      shadow.map = map
      keptAt = now
      isStale = false
    } else if (!moving.length && !hadMoving) {
      shadowMap.needsUpdate = false
      return
    }
    hadMoving = moving.length > 0
    const { clear } = gl
    gl.clear = () => {
      gl.copyTextureToTexture(kept!.depthTexture!, shadow.map!.depthTexture!)
      gl.setRenderTarget(shadow.map as WebGLRenderTarget)
    }
    try {
      without(still, draw)
    } finally {
      gl.clear = clear
    }
  }
  return () => {
    shadowMap.render = drawAll
    kept?.dispose()
    lit?.map?.dispose()
    if (lit) lit.map = null
  }
}

export function useShadows(every: () => number) {
  const gl = useThree((state) => state.gl)
  const since = useRef(Infinity)
  useEffect(() => {
    const { shadowMap } = gl
    shadowMap.autoUpdate = false
    const stop = keepShadows(gl)
    return () => {
      stop()
      shadowMap.autoUpdate = true
    }
  }, [gl])
  useFrame((_, delta) => {
    since.current += delta
    if (!isDue(since.current, every())) return
    since.current = 0
    gl.shadowMap.needsUpdate = true
  })
}
