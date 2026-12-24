import type { Errand } from '../../../../convex/lib/errands'
import { Sheet } from '../../ui/sheet'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

export function AskSheet({
  name,
  says,
  pay,
  onYes,
  onNo,
  onClose,
}: {
  name: string
  says: string
  onYes: () => void
  onNo: () => void
  onClose: () => void
} & Pick<Errand, 'pay'>) {
  return (
    <Sheet
      title={name}
      className="w-[min(380px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <p className="rounded-2xl rounded-bl-sm bg-muted px-4 py-3 text-base">
        {says}
      </p>
      <div className="mt-4 grid gap-2">
        <Button className="h-11" onClick={onYes}>
          I will do it, for {formatMoney(pay)}
        </Button>
        <Button variant="outline" className="h-11" onClick={onNo}>
          Not today
        </Button>
      </div>
    </Sheet>
  )
}
