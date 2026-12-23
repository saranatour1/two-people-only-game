import { useMutation } from 'convex/react'
import { useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import type { Look } from '../../../../convex/lib/look'
import { MAX_NAME } from '../../../../convex/lib/people'
import { useAction } from '../../use-action'
import { Wardrobe } from '../../ui/wardrobe'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

/** Another name and look for a townsperson. Only your flat sees it. */
export function Restyle({
  id,
  name: before,
  look,
  isChanged,
  onClose,
}: {
  id: string
  name: string
  look: Look
  isChanged: boolean
  onClose: () => void
}) {
  const restyle = useMutation(api.people.restyle)
  const unstyle = useMutation(api.people.unstyle)
  const { problem, run } = useAction()
  const [name, setName] = useState(before)
  return (
    <Wardrobe
      title={before}
      worn={look}
      run={run}
      problem={problem}
      onWear={(look) => restyle({ personId: id, name, look })}
      onClose={onClose}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="townsperson">Name</Label>
        <div className="flex gap-2">
          <Input
            id="townsperson"
            value={name}
            maxLength={MAX_NAME}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
          />
          {isChanged && (
            <Button
              variant="outline"
              className="h-auto"
              onClick={async () => {
                if (await run(() => unstyle({ personId: id }))) onClose()
              }}
            >
              Undo all changes
            </Button>
          )}
        </div>
      </div>
    </Wardrobe>
  )
}
