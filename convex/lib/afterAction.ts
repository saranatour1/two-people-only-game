import type { MutationCtx } from '../_generated/server'

type Work = () => Promise<void>

const waiting = new WeakMap<object, Array<Work>>()

export const expectWork = ({ db }: Pick<MutationCtx, 'db'>): void => {
  waiting.set(db, [])
}

export function afterAction({ db }: MutationCtx, work: Work): void {
  const works = waiting.get(db)
  if (!works)
    throw new Error('Write mutations with the ones from lib/functions.')
  works.push(work)
}

export async function finishWork({
  db,
}: Pick<MutationCtx, 'db'>): Promise<void> {
  const works = waiting.get(db) ?? []
  for (let work = works.shift(); work; work = works.shift()) await work()
}
