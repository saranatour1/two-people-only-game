import { useMutation } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import type { Calls } from '../../../../convex/lib/care'
import { PHONE, Sheet } from '../../ui/sheet'
import type { FeatureGame } from '../feature'
import { showInView } from '../../use-current'

const CHOICES: ReadonlyArray<{ id: Calls; label: string }> = [
  { id: 'never', label: 'Never' },
  { id: 'hourly', label: 'Once an hour' },
  { id: 'sometimes', label: 'Every half hour' },
  { id: 'often', label: 'Every ten minutes' },
]

/** How often the boss may call you. Your partner has their own. */
export function CallSettings({
  calls,
  run,
  onClose,
}: {
  calls: Calls
  run: FeatureGame['run']
  onClose: () => void
}) {
  const setCalls = useMutation(api.care.setCalls).withOptimisticUpdate(
    (store, { calls }) =>
      showInView(store, 'care', (now) => ({ ...now, calls })),
  )
  return (
    <Sheet title="Calls" className={PHONE} onClose={onClose}>
      <fieldset className="grid gap-1 pb-2">
        <legend className="mb-2 text-base font-medium">
          How often may the boss call, at most?
        </legend>
        {CHOICES.map(({ id, label }) => (
          <label
            key={id}
            className="flex min-h-11 items-center gap-3 rounded-lg px-2.5 hover:bg-muted has-focus-visible:outline-3 has-focus-visible:outline-ring"
          >
            <input
              type="radio"
              name="calls"
              value={id}
              checked={calls === id}
              onChange={() => void run(() => setCalls({ calls: id }))}
              className="size-5 accent-primary"
            />
            {label}
          </label>
        ))}
        <p className="mt-2 text-sm text-muted-foreground">
          Every job is on the map as well. You miss nothing without the calls.
        </p>
      </fieldset>
    </Sheet>
  )
}
