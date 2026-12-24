import { useMemo, useState } from 'react'
import type { Look } from '../../../../convex/lib/look'
import { WAYS, dutyText } from '../../../../convex/lib/settle'
import type { Job, Way } from '../../../../convex/lib/settle'
import type { House } from '../../types'
import { Sheet } from '../../ui/sheet'
import { handsOf } from './colors'
import { Coin, Die, Hand } from './drawings'
import type { HandColors } from './drawings'
import { JOB_ICONS } from './icons'
import { WAY_NAMES } from './words'
import { capital } from '~/lib/format'

/** What it is about, and how to settle it. */
export default function Starter({
  jobs,
  house,
  look,
  onStart,
  onClose,
}: {
  /** Whatever there is to do right now and nobody has lost yet. */
  jobs: ReadonlyArray<Job>
  house: House
  look: Look
  onStart: (job: Job, way: Way) => void
  onClose: () => void
}) {
  const [chosen, setChosen] = useState<Job | null>(null)
  const colors = useMemo(() => handsOf(look), [look])
  // Somebody may have done it in the meantime.
  const job = chosen && jobs.includes(chosen) ? chosen : jobs[0]
  return (
    <Sheet
      title="Chores"
      className="w-[min(30rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {job ? (
        <div className="grid gap-5">
          <fieldset className="grid gap-1.5">
            <legend className="sr-only">Chore</legend>
            {jobs.map((one) => {
              const JobIcon = JOB_ICONS[one]
              return (
                <label
                  key={one}
                  className="flex h-12 cursor-pointer items-center gap-3 rounded-xl bg-muted px-3 text-base font-semibold hover:bg-secondary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
                >
                  <input
                    type="radio"
                    name="job"
                    className="sr-only"
                    checked={one === job}
                    onChange={() => setChosen(one)}
                  />
                  <JobIcon className="size-5.5" />
                  {capital(dutyText(one, house.petName))}
                </label>
              )
            })}
          </fieldset>
          <ul className="grid grid-cols-2 gap-4 px-0.5 pb-1">
            {WAYS.map((way) => (
              <li key={way}>
                <button
                  type="button"
                  onClick={() => onStart(job, way)}
                  className="grid w-full justify-items-center gap-2 press rounded-2xl bg-white px-2 pt-4 pb-3 text-[0.9375rem] font-semibold focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
                >
                  <Picture way={way} house={house} colors={colors} />
                  {WAY_NAMES[way]}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p>
          Nothing to do right now. When there is a chore, a game here decides
          who does it.
        </p>
      )}
    </Sheet>
  )
}

function Picture({
  way,
  house,
  colors,
}: {
  way: Way
  house: House
  colors: HandColors
}) {
  switch (way) {
    case 'hands':
      return <Hand shape="scissors" {...colors} className="h-18 w-auto" />
    case 'coin':
      return (
        <Coin
          side="heads"
          look={house.look}
          species={house.species}
          className="size-18"
        />
      )
    case 'dice':
      return <Die value={6} color={colors.skin} className="size-18" />
    case 'guess':
      return (
        <span className="flex gap-3">
          <Hand
            shape="rock"
            {...colors}
            upright
            className="h-18 w-auto -scale-x-100"
          />
          <Hand shape="rock" {...colors} upright className="h-18 w-auto" />
        </span>
      )
  }
}
