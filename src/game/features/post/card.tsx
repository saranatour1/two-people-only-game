import { cn } from 'cn'
import { card } from '../../ui/hud'
import { BoxIcon } from '../../ui/icons'
import { Button } from '~/components/ui/button'

/** What the courier has to say for themselves. */
export function MissedCard({
  says,
  name,
  onShow,
  onClose,
}: {
  says: string
  /** What is in the parcel. */
  name: string
  onShow: () => void
  onClose: () => void
}) {
  return (
    <section
      role="alert"
      aria-label="The courier"
      className={cn(card, 'grid w-80 gap-3.5 p-4')}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground shadow-md">
          <BoxIcon className="size-6" />
        </span>
        <div className="grid min-w-0 gap-1">
          <h2 className="text-lg leading-tight font-black">The courier</h2>
          <p>“{says}”</p>
          <p className="text-sm">{name} waits for you at the post office.</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button className="h-11 text-base" onClick={onShow}>
          Show on map
        </Button>
        <Button variant="outline" className="h-11 text-base" onClick={onClose}>
          Later
        </Button>
      </div>
    </section>
  )
}
