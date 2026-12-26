import { useIsAlone } from '../flatmate-search'
import { Card } from './entry'
import { Paws } from './paws'
import { Button } from '~/components/ui/button'

export function FindFlatmate({ onClose }: { onClose: () => void }) {
  const isAlone = useIsAlone()
  return (
    <Card
      title="Looking for a flatmate"
      about={
        isAlone
          ? 'There is nobody to move in with right now. When somebody comes, you get a flat and a pet together. Keep this page open.'
          : null
      }
    >
      <Paws className="h-8 justify-self-start" />
      <Button
        autoFocus
        variant="outline"
        className="h-12 text-base"
        onClick={onClose}
      >
        Stop looking
      </Button>
    </Card>
  )
}
