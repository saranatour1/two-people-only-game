import {
  COOKBOOK,
  LESSONS,
  isForPet,
  isKnown,
} from '../../../../convex/lib/cooking'
import { FOOD, isCaught, isFood, stockOf } from '../../../../convex/lib/kitchen'
import type { FoodId, Kitchen } from '../../../../convex/lib/kitchen'
import { ItemPicture } from '../../ui/item-picture'
import { Sheet } from '../../ui/sheet'

type Page = (typeof COOKBOOK)[number]

/** Every dish: what it takes, what is missing, and how to learn the others. */
export function Cookbook({
  kitchen,
  petName,
  onClose,
}: {
  kitchen: Kitchen
  petName: string
  onClose: () => void
}) {
  const isMissing = (food: FoodId) => stockOf(kitchen, food) < 1
  const known = COOKBOOK.filter((dish) => isKnown(dish, kitchen.learned))
  const isReady = ({ needs }: Page) => !needs.filter(isFood).some(isMissing)
  const parts = [
    { title: 'You can cook', dishes: known.filter(isReady) },
    {
      title: 'Something is missing',
      dishes: known.filter((dish) => !isReady(dish)),
    },
  ]
  const others = COOKBOOK.filter((dish) => !known.includes(dish))
  return (
    <Sheet
      title="Cookbook"
      aside={
        <span className="text-sm font-bold">
          {known.length} of {COOKBOOK.length}
        </span>
      }
      className="w-[min(56rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <div className="grid items-start gap-6 md:grid-cols-[3fr_2fr]">
        <div className="grid gap-6">
          {parts.map(
            ({ title, dishes }) =>
              dishes.length > 0 && (
                <section key={title} className="grid gap-3">
                  <h3 className="font-black">{title}</h3>
                  <ul className="grid gap-2">
                    {dishes.map(({ id, name, needs }) => (
                      <li
                        key={id}
                        className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-muted px-4 py-2"
                      >
                        <span className="mr-auto font-bold">
                          {name}
                          {isForPet(id) && (
                            <span className="block text-xs font-medium">
                              For {petName}
                            </span>
                          )}
                        </span>
                        <ul className="flex gap-1">
                          {needs.filter(isFood).map((food) => (
                            <Ingredient
                              key={food}
                              food={food}
                              missing={isMissing(food)}
                            />
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </section>
              ),
          )}
        </div>
        {others.length > 0 && (
          <section className="grid gap-3">
            <h3 className="font-black">Still to learn</h3>
            <ul className="grid gap-2">
              {others.map(({ id, name, after }) => (
                <li
                  key={id}
                  className="grid gap-0.5 rounded-2xl border-3 border-dashed px-4 py-2"
                >
                  <span className="font-bold">{name}</span>
                  <span className="text-sm">{after && LESSONS[after]}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  )
}

const Ingredient = ({ food, missing }: { food: FoodId; missing: boolean }) => (
  <li className="grid w-16 justify-items-center text-center text-xs font-medium">
    <span className={missing ? 'size-9 opacity-35 grayscale' : 'size-9'}>
      <ItemPicture itemId={food} />
    </span>
    {FOOD[food].name}
    {missing && (
      <span className="font-bold text-destructive">
        {isCaught(food) ? 'Catch it' : 'Buy it'}
      </span>
    )}
  </li>
)
