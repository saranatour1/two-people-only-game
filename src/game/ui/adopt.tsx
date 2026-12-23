import { asset } from '~/assets'
import { useState } from 'react'
import { PET_LOOKS, findPetLook } from '../../../convex/lib/petLooks'
import { Card, Field } from './entry'
import { Button } from '~/components/ui/button'

const SPECIES = [
  { id: 'cat', label: 'Cat' },
  { id: 'dog', label: 'Dog' },
] as const

/** Who comes home with you. The pet itself sits in the room while you choose. */
export function Adopt({
  look,
  onLook,
  problem,
  onSubmit,
  onClose,
}: {
  look: string
  onLook: (id: string) => void
  problem: string | null
  onSubmit: (petName: string) => void
  onClose: () => void
}) {
  const [missing, setMissing] = useState(false)
  const { species, name } = findPetLook(look)
  return (
    <Card title="Adopt a pet">
      <form
        noValidate
        className="grid gap-4"
        onKeyDown={(event) => event.key === 'Escape' && onClose()}
        onSubmit={(event) => {
          event.preventDefault()
          const petName = String(
            new FormData(event.currentTarget).get('petName'),
          ).trim()
          setMissing(!petName)
          if (petName) onSubmit(petName)
        }}
      >
        <fieldset className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          <legend className="sr-only">Cat or dog</legend>
          {SPECIES.map(({ id, label }) => (
            <label
              key={id}
              className="grid h-10 cursor-pointer place-items-center rounded-lg text-base font-medium has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name="species"
                className="sr-only"
                autoFocus={species === id}
                checked={species === id}
                onChange={() =>
                  onLook(PET_LOOKS.find((one) => one.species === id)!.id)
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            <span className="sr-only">Looks: </span>
            {name}
          </legend>
          <div className="grid grid-cols-5 gap-1.5">
            {PET_LOOKS.filter((one) => one.species === species).map((one) => (
              <label
                key={one.id}
                title={one.name}
                className="aspect-square cursor-pointer overflow-hidden rounded-xl bg-muted hover:bg-secondary has-checked:bg-accent has-checked:outline-3 has-checked:outline-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
              >
                <input
                  type="radio"
                  name="look"
                  className="sr-only"
                  aria-label={one.name}
                  checked={one.id === look}
                  onChange={() => onLook(one.id)}
                />
                <img
                  src={asset(`/looks/${one.id}.webp`)}
                  alt=""
                  className="size-full object-cover"
                />
              </label>
            ))}
          </div>
        </fieldset>
        <Field
          label="Name"
          name="petName"
          autoComplete="off"
          maxLength={20}
          onChange={() => setMissing(false)}
          error={missing ? `Every ${species} needs a name.` : problem}
        />
        <Button type="submit" className="h-12 text-base">
          Adopt {species}
        </Button>
        <Button
          variant="link"
          className="h-9 justify-self-start px-0"
          onClick={onClose}
        >
          Back
        </Button>
      </form>
    </Card>
  )
}
