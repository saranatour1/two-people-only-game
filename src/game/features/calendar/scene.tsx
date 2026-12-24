import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { Block, Rod } from '../../world/parts'
import {
  daysOf,
  isSunday,
  monthName,
  monthOf,
  numberOf,
  weekdayName,
} from './days'
import { CALENDAR } from './places'

const PIXELS = 512
const PAPER = '#fff8e8'
const INK = '#2a1e20'
const HOLE = '#ecdcb4'
const HOLE_SUNDAY = '#e6b3a0'
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

/** The same page as in `sheet.tsx`, as much of it as you see from the room. */
function drawPage(pen: CanvasRenderingContext2D, today: string) {
  const scale = PIXELS / 540
  pen.setTransform(scale, 0, 0, scale, 0, 0)
  pen.fillStyle = PAPER
  pen.fillRect(0, 0, 540, 540)
  pen.fillStyle = '#0d7672'
  pen.fillRect(0, 0, 540, 150)
  pen.fillStyle = INK
  pen.fillRect(0, 144, 540, 10)
  pen.lineWidth = 16
  pen.strokeStyle = INK
  pen.strokeRect(0, 0, 540, 540)
  pen.fillStyle = '#ffffff'
  pen.font = `900 118px ${FONT}`
  pen.textAlign = 'left'
  pen.fillText(numberOf(today), 30, 118)
  pen.textAlign = 'right'
  pen.font = `900 42px ${FONT}`
  pen.fillText(weekdayName(today), 508, 70)
  pen.fillText(monthName(today), 508, 120)

  const days = daysOf(monthOf(today))
  // Mondays are first, and `getUTCDay` counts from Sunday.
  const before = (new Date(days[0]).getUTCDay() + 6) % 7
  days.forEach((day, index) => {
    const x = 66 + ((index + before) % 7) * 68
    const y = 192 + Math.floor((index + before) / 7) * 61
    const isToday = day === today
    pen.beginPath()
    pen.arc(x, y, isToday ? 25 : 20, 0, Math.PI * 2)
    pen.fillStyle = isToday ? '#ffc93c' : isSunday(day) ? HOLE_SUNDAY : HOLE
    pen.fill()
    if (!isToday) return
    pen.lineWidth = 8
    pen.stroke()
  })
}

/** What hangs on the wall. It shows today, for both of you. */
export default function OnTheWall({ today }: { today: string }) {
  const page = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = PIXELS
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    return { pen: canvas.getContext('2d')!, texture }
  }, [])
  useEffect(() => () => page.texture.dispose(), [page])
  useEffect(() => {
    drawPage(page.pen, today)
    page.texture.needsUpdate = true
  }, [page, today])

  const { x, y, z, size } = CALENDAR
  return (
    <group position={[x, y, z]}>
      <Block
        at={[0, 0, 0]}
        size={[size, size, 0.012]}
        color={PAPER}
        round={0.002}
      />
      <mesh position={[0, 0, 0.007]} receiveShadow>
        <planeGeometry args={[size, size]} />
        <meshStandardMaterial map={page.texture} roughness={0.85} />
      </mesh>
      <Rod
        at={[0, size / 2 - 0.02, 0.014]}
        radius={0.011}
        height={0.014}
        rotation={[Math.PI / 2, 0, 0]}
        color="#f2c81a"
        rough={0.4}
      />
    </group>
  )
}
