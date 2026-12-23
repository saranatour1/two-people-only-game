import { Tabs } from '@base-ui/react/tabs'
import { useMutation } from 'convex/react'
import { Suspense, lazy, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../../convex/_generated/api'
import {
  CLOTHES_COLORS,
  EYE_COLORS,
  GENDERS,
  GLASSES,
  HAIR_COLORS,
  MAX_SIZE,
  OUTFITS,
  PEOPLE,
  SKIN_COLORS,
  plain,
  randomLook,
} from '../../../convex/lib/look'
import type { Look } from '../../../convex/lib/look'
import type { Run } from '../use-action'
import { Sheet } from './sheet'
import { Button } from '~/components/ui/button'

const Mirror = lazy(() => import('../world/mirror'))

const TABS = [
  { id: 'person', name: 'Blob' },
  { id: 'face', name: 'Face' },
  { id: 'clothes', name: 'Clothes' },
] as const
type Tab = (typeof TABS)[number]['id']

const bottomOf = (outfit: Look['outfit']) =>
  OUTFITS.find(({ id }) => id === outfit)!.bottom
const outfitOf = (outfit: Look['outfit']) =>
  OUTFITS.find(({ id }) => id === outfit)!.name
/** What the color for hair is for, such as "Ears". */
const topOf = (person: Look['person']) =>
  PEOPLE.find(({ id }) => id === person)!.on

/** Another blob, in the same clothes. */
const become = (look: Look | null, person: Look['person']): Look =>
  look ? { ...look, person } : plain(person, 'stripes')

/**
 * Try things on in the mirror. Nobody else sees them until you wear them.
 * New players start here, with nobody in the mirror until they choose.
 */
export function Wardrobe({
  worn,
  run,
  problem,
  title = worn ? 'Wardrobe' : 'Who are you?',
  onWear,
  onClose,
  children,
}: {
  worn: Look | null
  run: Run
  problem: string | null
  title?: string
  /** Dresses someone else instead of you. */
  onWear?: (look: Look) => Promise<unknown>
  onClose: () => void
  /** Goes above everything there is to choose. */
  children?: ReactNode
}) {
  const dress = useMutation(api.users.dress)
  const wear = onWear ?? ((look: Look) => dress({ look }))
  const [look, setLook] = useState(worn)
  const [gender, setGender] = useState(worn?.gender ?? null)
  const [hint, setHint] = useState(false)
  const [tab, setTab] = useState<Tab>('person')
  const change = (part: Partial<Look>) =>
    setLook((now) => now && { ...now, ...part })
  const bottom = look && bottomOf(look.outfit)
  const panel = 'grid content-start gap-4 outline-none'
  return (
    <Sheet
      title={title}
      className="w-[min(1040px,calc(100vw-2rem))]"
      onClose={worn ? onClose : undefined}
    >
      <div className="grid gap-5 md:grid-cols-[20rem_1fr]">
        <div className="h-[34dvh] overflow-hidden rounded-xl bg-[#c9c3b8] md:h-[min(36rem,calc(100dvh-7.5rem))]">
          <Suspense>
            {look && <Mirror look={look} close={tab === 'face'} />}
          </Suspense>
        </div>
        <div className="flex min-h-0 flex-col gap-4 md:h-[min(36rem,calc(100dvh-7.5rem))]">
          {children}
          <Tabs.Root
            value={tab}
            onValueChange={(next) => setTab(next as Tab)}
            className="flex min-h-0 flex-1 flex-col gap-4"
          >
            {look && (
              <Tabs.List className="flex gap-1 rounded-xl bg-muted p-1">
                {TABS.map(({ id, name }) => (
                  <Tabs.Tab
                    key={id}
                    value={id}
                    className="h-9 flex-1 rounded-lg text-sm font-semibold hover:bg-card/60 focus-visible:outline-3 focus-visible:outline-ring data-active:bg-card data-active:shadow-sm"
                  >
                    {name}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            )}
            <div className="-m-1.5 min-h-0 flex-1 overflow-y-auto p-1.5">
              <Tabs.Panel value="person" className={panel}>
                <Choices title="Gender" className="flex flex-wrap gap-2">
                  {(group) =>
                    [...GENDERS, { id: null, name: 'Rather not say' }].map(
                      ({ id, name }) => (
                        <Chip
                          key={name}
                          group={group}
                          name={name}
                          checked={gender === id}
                          onChoose={() => setGender(id)}
                        />
                      ),
                    )
                  }
                </Choices>
                <Pictures
                  title="Looks"
                  kind="face"
                  options={PEOPLE}
                  chosen={look?.person ?? null}
                  onChoose={(person) => setLook(become(look, person))}
                />
                {look && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Size
                      title="Height"
                      ends={['Shorter', 'Taller']}
                      value={look.height}
                      onChange={(height) => change({ height })}
                    />
                    <Size
                      title="Build"
                      ends={['Slimmer', 'Broader']}
                      value={look.width}
                      onChange={(width) => change({ width })}
                    />
                  </div>
                )}
              </Tabs.Panel>
              {look && (
                <>
                  <Tabs.Panel value="face" className={panel}>
                    <Colors
                      title="Skin"
                      colors={SKIN_COLORS}
                      chosen={look.skin}
                      onChoose={(skin) => change({ skin })}
                    />
                    <Colors
                      title="Eyes"
                      colors={EYE_COLORS}
                      chosen={look.eyes}
                      onChoose={(eyes) => change({ eyes })}
                    />
                    <Colors
                      title={topOf(look.person)}
                      colors={HAIR_COLORS}
                      chosen={look.hair}
                      onChoose={(hair) => change({ hair })}
                    />
                    <Choices title="Glasses" className="flex flex-wrap gap-2">
                      {(group) =>
                        [{ id: null, name: 'None' }, ...GLASSES].map(
                          ({ id, name }) => (
                            <Chip
                              key={name}
                              group={group}
                              name={name}
                              checked={look.glasses === id}
                              onChoose={() => change({ glasses: id })}
                            />
                          ),
                        )
                      }
                    </Choices>
                  </Tabs.Panel>
                  <Tabs.Panel value="clothes" className={panel}>
                    <Pictures
                      title="Outfit"
                      kind="outfit"
                      options={OUTFITS}
                      chosen={look.outfit}
                      onChoose={(outfit) => change({ outfit })}
                    />
                    {look.outfit !== 'none' && (
                      <Colors
                        title={bottom ? 'Top' : outfitOf(look.outfit)}
                        colors={CLOTHES_COLORS}
                        chosen={look.top}
                        onChoose={(top) => change({ top })}
                      />
                    )}
                    {bottom && (
                      <Colors
                        title={bottom}
                        colors={CLOTHES_COLORS}
                        chosen={look.bottom}
                        onChoose={(bottom) => change({ bottom })}
                      />
                    )}
                    <Colors
                      title="Shoes"
                      colors={CLOTHES_COLORS}
                      chosen={look.shoes}
                      onChoose={(shoes) => change({ shoes })}
                    />
                  </Tabs.Panel>
                </>
              )}
            </div>
          </Tabs.Root>
          <div className="flex items-center gap-2">
            <Button
              className="h-12 px-8 text-base"
              onClick={async () => {
                if (!look) return setHint(true)
                if (await run(() => wear({ ...look, gender }))) onClose()
              }}
            >
              {onWear ? 'Save' : worn ? 'Wear it' : 'This is me'}
            </Button>
            <Button
              variant="outline"
              className="h-12 px-5 text-base"
              onClick={() => setLook(randomLook())}
            >
              Surprise me
            </Button>
            <p role="status" className="ml-2 text-sm font-medium">
              {hint && !look ? 'Pick someone first.' : problem}
            </p>
          </div>
        </div>
      </div>
    </Sheet>
  )
}

function Choices({
  title,
  hidesTitle = false,
  className,
  children,
}: {
  title: string
  /** Leaves it to screen readers, where the title already shows. */
  hidesTitle?: boolean
  className: string
  children: (group: string) => ReactNode
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-labelledby={id} className="grid gap-1.5">
      <p id={id} className={hidesTitle ? 'sr-only' : 'text-sm font-semibold'}>
        {title}
      </p>
      <div className={className}>{children(id)}</div>
    </div>
  )
}

type Option = {
  group: string
  name: string
  checked: boolean
  onChoose: () => void
}

const Radio = ({ group, name, checked, onChoose }: Option) => (
  <input
    type="radio"
    name={group}
    aria-label={name}
    checked={checked}
    onChange={onChoose}
    className="absolute inset-0 size-full cursor-pointer opacity-0"
  />
)

const ring =
  'relative block cursor-pointer ring-ring has-checked:ring-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring'
const swatch = `${ring} h-9 rounded-lg border border-black/15 ring-offset-2 ring-offset-card`

const Chip = (option: Option) => (
  <label
    className={`${swatch} grid place-items-center bg-card px-2.5 text-sm font-medium`}
  >
    <Radio {...option} />
    {option.name}
  </label>
)

function Pictures<Id extends string>({
  title,
  kind,
  options,
  chosen,
  onChoose,
}: {
  title: string
  kind: 'face' | 'outfit'
  options: ReadonlyArray<{ id: Id; name: string }>
  chosen: Id | null
  onChoose: (id: Id) => void
}) {
  const tall = kind === 'outfit'
  return (
    <Choices
      title={title}
      className={
        tall
          ? 'grid grid-cols-6 gap-2'
          : 'grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8'
      }
    >
      {(group) =>
        options.map(({ id, name }) => (
          <label
            key={id}
            title={name}
            className={`${ring} overflow-hidden rounded-xl bg-muted`}
          >
            <Radio
              group={group}
              name={name}
              checked={chosen === id}
              onChoose={() => onChoose(id)}
            />
            <img
              src={`/blobs/${kind}-${id}.webp`}
              alt=""
              width={160}
              height={tall ? 240 : 160}
              className="w-full"
            />
          </label>
        ))
      }
    </Choices>
  )
}

export function Colors<Id extends string>({
  title,
  hidesTitle,
  colors,
  chosen,
  onChoose,
}: {
  title: string
  hidesTitle?: boolean
  colors: ReadonlyArray<{ id: Id; name: string; color: string }>
  chosen: Id | null
  onChoose: (id: Id | null) => void
}) {
  return (
    <Choices
      title={title}
      hidesTitle={hidesTitle}
      className="flex flex-wrap gap-2"
    >
      {(group) => (
        <>
          <Chip
            group={group}
            name="Original"
            checked={chosen === null}
            onChoose={() => onChoose(null)}
          />
          {colors.map(({ id, name, color }) => (
            <label
              key={id}
              title={name}
              className={`${swatch} w-9`}
              style={{ backgroundColor: color }}
            >
              <Radio
                group={group}
                name={name}
                checked={chosen === id}
                onChoose={() => onChoose(id)}
              />
            </label>
          ))}
        </>
      )}
    </Choices>
  )
}

function Size({
  title,
  ends,
  value,
  onChange,
}: {
  title: string
  ends: [string, string]
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-sm font-semibold">{title}</span>
      <input
        type="range"
        min={-MAX_SIZE}
        max={MAX_SIZE}
        step={1}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="h-6 w-full cursor-pointer accent-primary"
      />
      <span
        aria-hidden="true"
        className="flex justify-between text-sm text-muted-foreground"
      >
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </span>
    </label>
  )
}
