import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { Block, Rod } from '../../world/parts'
import './calendar.css'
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
const PAPER = '#eceae6'
const INK = '#141413'
const SOFT = '#8b8983'
const FONT = "'Martian Mono', monospace"

/** The same page as in `sheet.tsx`, as much of it as you see from the room. */
function drawPage(pen: CanvasRenderingContext2D, today: string) {
  const scale = PIXELS / 540
  pen.setTransform(scale, 0, 0, scale, 0, 0)
  pen.fillStyle = PAPER
  pen.fillRect(0, 0, 540, 540)
  pen.fillStyle = INK
  pen.textBaseline = 'alphabetic'
  pen.font = `300 106px ${FONT}`
  pen.fillText(numberOf(today), 27, 126)
  pen.font = `400 26px ${FONT}`
  pen.textAlign = 'right'
  pen.fillText(weekdayName(today), 508, 88)
  pen.fillStyle = SOFT
  pen.fillText(monthName(today), 508, 124)
  pen.textAlign = 'left'

  const days = daysOf(monthOf(today))
  // Mondays are first, and `getUTCDay` counts from Sunday.
  const before = (new Date(days[0]).getUTCDay() + 6) % 7
  days.forEach((day, index) => {
    const x = 32 + ((index + before) % 7) * 68 + 34
    const y = 166 + Math.floor((index + before) / 7) * 60 + 30
    const isToday = day === today
    pen.beginPath()
    pen.arc(x, y, isToday ? 22 : 17, 0, Math.PI * 2)
    pen.fillStyle = isToday ? '#f2c81a' : isSunday(day) ? '#b9b6ae' : '#d8d5ce'
    pen.fill()
    if (!isToday) return
    pen.beginPath()
    pen.arc(x, y, 14, 0, Math.PI * 2)
    pen.fillStyle = INK
    pen.fill()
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
    let isOld = false
    const draw = () => {
      if (isOld) return
      drawPage(page.pen, today)
      page.texture.needsUpdate = true
    }
    draw()
    // Once more in its own typeface, as soon as that is there.
    void document.fonts.load(`300 106px ${FONT}`).then(draw, () => {})
    return () => {
      isOld = true
    }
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
