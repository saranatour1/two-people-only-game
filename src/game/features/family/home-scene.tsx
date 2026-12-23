import { useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { Block } from '../../world/parts'

/** What a family adds to the flat. */
export default function HomeScene({
  certificate,
}: {
  /** Who is married, and since when. */
  certificate: { names: string; on: string } | null
}) {
  return certificate && <Certificate {...certificate} />
}

/** Where it hangs. */
const WALL = { x: -5.55, y: 1.8, z: -4.94 }

function Certificate({ names, on }: { names: string; on: string }) {
  const picture = useMemo(() => print(names, on), [names, on])
  return (
    <group position={[WALL.x, WALL.y, WALL.z]}>
      <Block
        at={[0, 0, 0]}
        size={[0.6, 0.78, 0.035]}
        color="#b8893d"
        metal={0.35}
        rough={0.4}
        round={0.01}
      />
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[0.52, 0.7]} />
        <meshStandardMaterial map={picture} roughness={0.8} />
      </mesh>
    </group>
  )
}

function print(names: string, on: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 416
  canvas.height = 560
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#fbf7ec'
  pen.fillRect(0, 0, 416, 560)
  pen.strokeStyle = '#b8893d'
  pen.lineWidth = 6
  pen.strokeRect(20, 20, 376, 520)
  pen.fillStyle = '#2b2622'
  pen.textAlign = 'center'
  const write = (text: string, y: number, size: number) => {
    pen.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
    pen.fillText(text, 208, y, 340)
  }
  write('Eheurkunde', 100, 50)
  write(names, 390, 38)
  write(on, 440, 28)
  // Two rings, and a stamp that says it counts.
  pen.lineWidth = 13
  for (const x of [172, 244]) {
    pen.beginPath()
    pen.arc(x, 230, 56, 0, Math.PI * 2)
    pen.stroke()
  }
  pen.strokeStyle = pen.fillStyle = '#2f5da8'
  pen.lineWidth = 5
  pen.beginPath()
  pen.arc(330, 490, 34, 0, Math.PI * 2)
  pen.stroke()
  pen.font = '700 30px system-ui, sans-serif'
  pen.fillText('IV', 330, 501)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
