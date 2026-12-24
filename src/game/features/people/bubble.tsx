import { cn } from 'cn'
import { Html } from '@react-three/drei'
import { useRef } from 'react'
import { Vector3 } from 'three'
import type { Camera, Object3D } from 'three'
import { boxesOver, dodge } from '../../ui/boxes'
import { HeartIcon } from '../../ui/icons'
import type { Speech } from './folk'

const point = new Vector3()

/** Where this is on the screen, or right beside whatever would cover it there. */
function inSight(
  words: HTMLElement | null,
  over: Object3D,
  camera: Camera,
  size: { width: number; height: number },
) {
  point.setFromMatrixPosition(over.matrixWorld).project(camera)
  const x = ((point.x + 1) / 2) * size.width
  const y = ((1 - point.y) / 2) * size.height
  if (!words) return [x, y]
  const { offsetWidth, offsetHeight } = words
  const box = {
    left: x - offsetWidth / 2,
    right: x + offsetWidth / 2,
    // It stands on its place.
    top: y - offsetHeight,
    bottom: y,
  }
  const way = dodge(box, boxesOver(), size)
  return [x + way.x, y + way.y]
}

/** What somebody says, over their head. */
export function Bubble({ speech, y }: { speech: Speech; y: number }) {
  const words = useRef<HTMLParagraphElement>(null)
  return (
    <Html
      center
      calculatePosition={(over, camera, size) =>
        inSight(words.current, over, camera, size)
      }
      position={[0, y, 0]}
      zIndexRange={[7, 7]}
      style={{ pointerEvents: 'none' }}
    >
      <p
        key={speech.count}
        ref={words}
        role="status"
        className={cn(
          'relative w-max max-w-64 -translate-y-1/2 rounded-2xl px-3.5 py-2 text-center text-balance shadow-lg',
          speech.feels === 'furious'
            ? 'shouting bg-destructive text-xl font-extrabold text-white'
            : 'bg-card text-base font-medium text-card-foreground',
        )}
      >
        {speech.says}
        {speech.liked && (
          <HeartIcon className="absolute -top-2 -right-2 size-6 text-[#d1495b]" />
        )}
      </p>
    </Html>
  )
}
