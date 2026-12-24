import { CompressedTexture, Material, Mesh, Texture } from 'three'
import type { DirectionalLight, Object3D, WebGLRenderer } from 'three'
import { carried } from '../carried'

/**
 * What drawing costs, in numbers. Only there with `?stats` in the address, for
 * finding out why a computer is slow that nobody else can look at.
 */

const MB = 1_048_576
/** Uncompressed, with the smaller copies that go with every picture. */
const BYTES_PER_PICTURE_DOT = 4 * 1.33
/** How many times smaller a compressed picture is. */
const COMPRESSED_TIMES_SMALLER = 4
/** Four samples of colour and depth, and the two pictures that get shown. */
const BYTES_PER_SCREEN_DOT = 4 * 8 + 8
const REFRESH_MS = 1_000

type Canvas = {
  pictures: number
  /** Milliseconds of work by the page, for all of these pictures. */
  took: number
  calls: number
  triangles: number
  gl: WebGLRenderer
  scene: Object3D
}

const isWanted =
  typeof location !== 'undefined' &&
  new URLSearchParams(location.search).has('stats')

/** The graphics chip. One with "SwiftShader" or "Basic" in it is none at all. */
function chipOf(gl: WebGLRenderer) {
  const context = gl.getContext()
  const names = context.getExtension('WEBGL_debug_renderer_info')
  return String(
    context.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER),
  )
}

/** Roughly how much a scene takes on the graphics chip, in megabytes. */
function memoryOf({ gl, scene }: Canvas) {
  const pictures = new Set<Texture>()
  let bytes = gl.domElement.width * gl.domElement.height * BYTES_PER_SCREEN_DOT
  scene.traverse((part) => {
    const { map } = (part as Partial<DirectionalLight>).shadow ?? {}
    // One picture of the shadows, and one of those that stand still.
    if (map) bytes += map.width * map.height * 3 * 2
    if (!(part instanceof Mesh)) return
    for (const material of [part.material].flat())
      if (material instanceof Material)
        for (const value of Object.values(material))
          if (value instanceof Texture) pictures.add(value)
  })
  for (const picture of pictures) {
    const { image } = picture
    const { width = 0, height = 0 } = (image ?? {}) as Partial<ImageData>
    bytes +=
      (width * height * BYTES_PER_PICTURE_DOT) /
      (picture instanceof CompressedTexture ? COMPRESSED_TIMES_SMALLER : 1)
  }
  return Math.round(bytes / MB)
}

function build() {
  const canvases = new Map<string, Canvas>()
  const box = document.createElement('div')
  box.className =
    'pointer-events-none fixed bottom-2 left-2 z-[60] flex max-w-md flex-col items-start gap-2 rounded-lg bg-black/80 p-3 text-xs text-white'
  const text = document.createElement('pre')
  text.className = 'whitespace-pre-wrap tabular-nums'
  const copy = document.createElement('button')
  copy.type = 'button'
  copy.className =
    'pointer-events-auto min-h-8 rounded-md bg-white px-3 text-black'
  copy.textContent = 'Copy numbers'
  copy.onclick = () => void navigator.clipboard.writeText(text.textContent)
  box.append(text, copy)
  document.body.append(box)

  let began = 0
  let shownAt = performance.now()
  setInterval(() => {
    const now = performance.now()
    const seconds = (now - shownAt) / 1_000
    shownAt = now
    const lines = [...canvases].map(([name, canvas]) => {
      const { gl, pictures, took, calls, triangles } = canvas
      const { width, height } = gl.domElement
      const { textures, geometries } = gl.info.memory
      const line = [
        `${name}: ${(pictures / seconds).toFixed(0)} pictures a second, ${width} x ${height}`,
        `  ${calls} draw calls, ${triangles.toLocaleString('en')} triangles, ${pictures ? (took / pictures).toFixed(1) : 0} ms of code each`,
        `  about ${memoryOf(canvas)} MB, ${textures} textures, ${geometries} shapes, ${gl.info.programs?.length} programs`,
      ]
      canvas.pictures = canvas.took = 0
      return line.join('\n')
    })
    const [first] = canvases.values()
    const { memory } = performance as { memory?: { usedJSHeapSize: number } }
    text.textContent = [
      ...lines,
      carried.says(),
      memory && `Page: ${Math.round(memory.usedJSHeapSize / MB)} MB`,
      first && `Graphics: ${chipOf(first.gl)}`,
      `Screen: ${innerWidth} x ${innerHeight} at ${devicePixelRatio}`,
    ]
      .filter(Boolean)
      .join('\n')
  }, REFRESH_MS)

  return {
    begin(gl: WebGLRenderer) {
      // One picture is drawn in several passes.
      gl.info.autoReset = false
      gl.info.reset()
      began = performance.now()
    },
    end(name: string, gl: WebGLRenderer, scene: Object3D) {
      const { pictures, took } = canvases.get(name) ?? { pictures: 0, took: 0 }
      canvases.set(name, {
        pictures: pictures + 1,
        took: took + performance.now() - began,
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        gl,
        scene,
      })
    },
  }
}

export const readout = isWanted ? build() : null
