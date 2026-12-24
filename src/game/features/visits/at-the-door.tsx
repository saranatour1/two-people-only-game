import { cn } from 'cn'
import { card } from '../../ui/hud'
import { DoorIcon } from '../../ui/icons'
import { Button } from '~/components/ui/button'

/** Above the phone while somebody waits to be let in. */
export function AtTheDoor({
  name,
  onLetIn,
  onIgnore,
}: {
  /** What it says on their door. */
  name: string
  onLetIn: () => void
  onIgnore: () => void
}) {
  return (
    <section
      role="alert"
      aria-label={`${name} is at the door`}
      className={cn(card, 'grid w-80 gap-3.5 p-4')}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-md">
          <DoorIcon className="size-6" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg leading-tight font-black">
            {name} is at the door
          </h2>
          <p className="text-sm">Guests can look around and eat your food.</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button className="h-11 text-base" onClick={onLetIn}>
          Let them in
        </Button>
        <Button variant="outline" className="h-11 text-base" onClick={onIgnore}>
          Not now
        </Button>
      </div>
    </section>
  )
}
