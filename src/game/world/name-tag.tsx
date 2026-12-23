import { Html } from '@react-three/drei'
import { cn } from 'cn'

/**
 * Floats over your partner in their colour, so you can tell the one other
 * player from the townspeople, who have none.
 */
export function NameTag({ name, second }: { name: string; second: boolean }) {
  return (
    <Html
      center
      // Under the button on them, and under what townspeople say.
      zIndexRange={[4, 4]}
      style={{ pointerEvents: 'none' }}
    >
      <p
        className={cn(
          'w-max max-w-40 -translate-y-1/2 truncate rounded-full px-2.5 py-0.5 text-sm font-semibold text-white shadow-md',
          second ? 'bg-[#a34f28]' : 'bg-primary',
        )}
      >
        {name}
      </p>
    </Html>
  )
}
