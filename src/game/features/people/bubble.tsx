import { cn } from 'cn'
import { Html } from '@react-three/drei'
import { HeartIcon } from '../../ui/icons'
import type { Speech } from './folk'

/** What somebody says, over their head. */
export function Bubble({ speech, y }: { speech: Speech; y: number }) {
  return (
    <Html
      center
      position={[0, y, 0]}
      zIndexRange={[7, 7]}
      style={{ pointerEvents: 'none' }}
    >
      <p
        key={speech.count}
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
