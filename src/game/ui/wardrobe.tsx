import { asset } from '~/assets'
import { Tabs } from '@base-ui/react/tabs'
import {
  Slider,
  SliderControl,
  SliderThumb,
  SliderTrack,
} from '@ui-sdk/react/slider'
import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { Suspense, lazy, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../../convex/_generated/api'
import {
  CLOTHES_COLORS,
  EYE_COLORS,
  GLASSES,
  HAIRSTYLES,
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
import { Ball } from './ball'
import { Fetching } from './paws'
import { Sheet } from './sheet'
import { Button } from '~/components/ui/button'

const Mirror = lazy(() => import('../world/mirror'))

const TABS = [
  { id: 'person', name: 'Body' },
  { id: 'face', name: 'Face' },
  { id: 'clothes', name: 'Clothes' },
] as const
type Tab = (typeof TABS)[number]['id']

const bottomOf = (outfit: Look['outfit']) =>
  OUTFITS.find(({ id }) => id === outfit)!.bottom
const outfitOf = (outfit: Look['outfit']) =>
  OUTFITS.find(({ id }) => id === outfit)!.name
/** What the color for hair is for, such as "Ears", or null if there is none. */
const topOf = ({ person, hairstyle }: Look) =>
  hairstyle ? 'Hair' : PEOPLE.find(({ id }) => id === person)!.on

/** Somebody else, in the same clothes. */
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
  title = 'Wardrobe',
  save = 'Save look',
  onWear,
  onClose,
  children,
}: {
  worn: Look | null
  run: Run
  problem: string | null
  title?: string
  /** What the button says that puts it on. */
  save?: string
  /** Dresses someone else instead of you. */
  onWear?: (look: Look) => Promise<unknown>
  onClose: () => void
  /** Goes above everything there is to choose. */
  children?: ReactNode
}) {
  const dress = useMutation(api.users.dress)
  const wear = onWear ?? ((look: Look) => dress({ look }))
  const [look, setLook] = useState(worn)
  const [hint, setHint] = useState(false)
  const [tab, setTab] = useState<Tab>('person')
  const change = (part: Partial<Look>) =>
    setLook((now) => now && { ...now, ...part })
  const bottom = look && bottomOf(look.outfit)
  const onTop = look && topOf(look)
  const panel = 'grid content-start gap-3.5 outline-none'
  return (
    <Sheet
      title={title}
      className="w-[min(1040px,calc(100vw-2rem))]"
      onClose={worn ? onClose : undefined}
    >
      <div className="grid gap-5 md:grid-cols-[20rem_1fr]">
        <div className="h-[34dvh] overflow-hidden rounded-xl bg-[#c9c3b8] md:h-[min(36rem,calc(100dvh-7.5rem))]">
          <Suspense fallback={<Fetching className="h-full text-[#4d473d]" />}>
            {look ? (
              <Mirror look={look} close={tab === 'face'} />
            ) : (
              <p className="grid h-full place-items-center px-6 text-center text-lg font-semibold text-[#4d473d]">
                Pick a look
              </p>
            )}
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
              <Tabs.List
                activateOnFocus
                className="relative flex gap-1 rounded-xl bg-muted p-1"
              >
                {TABS.map(({ id, name }) => (
                  <Tabs.Tab
                    key={id}
                    value={id}
                    className="group flex h-11 flex-1 items-center justify-center gap-2.5 rounded-lg text-sm font-semibold hover:bg-card/60 focus-visible:outline-3 focus-visible:outline-ring data-active:bg-card data-active:shadow-sm"
                  >
                    <span
                      aria-hidden="true"
                      className="hollow size-6 shrink-0"
                    />
                    {name}
                  </Tabs.Tab>
                ))}
                <Ball on="[aria-selected=true] > .hollow" size={17} />
              </Tabs.List>
            )}
            <div className="-m-2 min-h-0 flex-1 overflow-y-auto p-2">
              <Tabs.Panel value="person" className={panel}>
                <Pictures
                  title="Looks"
                  kind="face"
                  options={PEOPLE}
                  chosen={look?.person ?? null}
                  onChoose={(person) => setLook(become(look, person))}
                />
                {look && (
                  <div className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
                    <Size
                      title="Height"
                      value={look.height}
                      onChange={(height) => change({ height })}
                    />
                    <Size
                      title="Width"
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
                    <Choices title="Hairstyle" className={ROW} rolls>
                      {(group) =>
                        [{ id: null, name: 'None' }, ...HAIRSTYLES].map(
                          ({ id, name }) => (
                            <Chip
                              key={name}
                              group={group}
                              name={name}
                              checked={(look.hairstyle ?? null) === id}
                              onChoose={() => change({ hairstyle: id })}
                            />
                          ),
                        )
                      }
                    </Choices>
                    {onTop && (
                      <Colors
                        title={onTop}
                        colors={HAIR_COLORS}
                        chosen={look.hair}
                        onChoose={(hair) => change({ hair })}
                      />
                    )}
                    <Choices title="Glasses" className={ROW} rolls>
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
          <div className="flex flex-wrap items-center gap-3 pb-1.5 pl-1">
            <Button
              className="h-12 px-8 text-base"
              onClick={async () => {
                if (!look) return setHint(true)
                if (await run(() => wear(look))) onClose()
              }}
            >
              {save}
            </Button>
            <Button
              variant="outline"
              className="h-12 px-5 text-base"
              onClick={() => setLook(randomLook())}
            >
              Random look
            </Button>
            <p role="status" className="ml-2 text-sm font-medium">
              {hint && !look ? 'Pick a look first.' : problem}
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
  rolls = false,
  className,
  children,
}: {
  title: string
  /** Leaves it to screen readers, where the title already shows. */
  hidesTitle?: boolean
  /** A ball lies in what is chosen. */
  rolls?: boolean
  className: string
  children: (group: string) => ReactNode
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-labelledby={id} className="grid gap-2">
      <p id={id} className={hidesTitle ? 'sr-only' : LABEL}>
        {title}
      </p>
      <div className={cn('relative', className)}>
        {children(id)}
        {rolls && <Ball on=":checked + .hollow" size={16} />}
      </div>
    </div>
  )
}

const ROW = 'flex flex-wrap gap-x-2.5 gap-y-2'
const LABEL = 'text-sm font-semibold'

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
    className="peer absolute inset-0 size-full cursor-pointer opacity-0"
  />
)

/** The hollow of one option. The ball lies in the one that is chosen. */
const HOLLOW =
  'hollow block size-8 shrink-0 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring'

const Chip = (option: Option) => (
  <label className="relative flex h-8 cursor-pointer items-center gap-1.5 pr-2 text-sm font-medium">
    <Radio {...option} />
    <span className={HOLLOW} />
    <span className="rounded-md px-1.5 py-0.5 peer-checked:bg-accent peer-checked:font-semibold">
      {option.name}
    </span>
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
          ? 'grid grid-cols-6 gap-3'
          : 'grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-8'
      }
    >
      {(group) =>
        options.map(({ id, name }) => (
          <label
            key={id}
            title={name}
            className="relative block cursor-pointer"
          >
            <Radio
              group={group}
              name={name}
              checked={chosen === id}
              onChoose={() => onChoose(id)}
            />
            <span
              className={cn(
                'relative block overflow-hidden bg-white after:absolute after:inset-0 after:rounded-[inherit] after:pressed peer-checked:shadow-md peer-checked:outline-3 peer-checked:outline-offset-5 peer-checked:outline-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-5 peer-focus-visible:outline-ring',
                tall ? 'rounded-xl' : 'rounded-full',
              )}
            >
              <img
                src={asset(`/blobs/${kind}-${id}.webp`)}
                alt=""
                width={160}
                height={tall ? 240 : 160}
                className="w-full"
              />
            </span>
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
    <Choices title={title} hidesTitle={hidesTitle} rolls className={ROW}>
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
              className="relative block cursor-pointer"
            >
              <Radio
                group={group}
                name={name}
                checked={chosen === id}
                onChoose={() => onChoose(id)}
              />
              <span className={HOLLOW} style={{ backgroundColor: color }} />
            </label>
          ))}
        </>
      )}
    </Choices>
  )
}

function Size({
  title,
  value,
  onChange,
}: {
  title: string
  value: number
  onChange: (value: number) => void
}) {
  const id = useId()
  return (
    <div className="grid gap-2">
      <p id={id} className={LABEL}>
        {title}
      </p>
      <Slider
        min={-MAX_SIZE}
        max={MAX_SIZE}
        step={1}
        value={value}
        onValueChange={onChange}
      >
        <SliderControl className="relative flex h-9 cursor-pointer touch-none items-center px-4">
          <SliderTrack className="relative h-2 w-full rounded-full bg-secondary pressed">
            {STOPS.map((stop) => (
              <span
                key={stop}
                aria-hidden="true"
                className="hollow absolute top-1/2 size-6.5 -translate-1/2"
                style={{ left: `${(stop / (STOPS.length - 1)) * 100}%` }}
              />
            ))}
            <SliderThumb
              aria-labelledby={id}
              className="top-1/2 size-8 -translate-y-1/2 rounded-full has-focus-visible:outline-3 has-focus-visible:outline-ring"
            />
          </SliderTrack>
          <Ball on="[data-slot=slider-thumb]" size={20} />
        </SliderControl>
      </Slider>
    </div>
  )
}

/** One hollow for each size there is. */
const STOPS = Array.from({ length: 2 * MAX_SIZE + 1 }, (_, index) => index)
