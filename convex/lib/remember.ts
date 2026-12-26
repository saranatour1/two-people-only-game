import { convexToJson, jsonToConvex } from 'convex/values'
import type { Value } from 'convex/values'

const REMEMBERED_TABLES = ['households', 'users']
const READS = ['collect', 'take', 'first', 'unique', 'paginate']

type Doc = Record<string, unknown>
type Database = {
  get: (...args: Array<any>) => Promise<any>
  query: (table: any) => any
  patch: (...args: Array<any>) => Promise<void>
  replace: (...args: Array<any>) => Promise<void>
  delete: (...args: Array<any>) => Promise<void>
}

const isElsewhere = ([table, id]: Array<unknown>) =>
  typeof id === 'string' && !REMEMBERED_TABLES.includes(table as string)

function asStored(change: Doc): Doc {
  return Object.fromEntries(
    Object.entries(change).map(([name, value]) => [
      name,
      value === undefined
        ? undefined
        : jsonToConvex(convexToJson(value as Value)),
    ]),
  )
}

function afterPatch(doc: Doc, change: Doc): Doc {
  return Object.fromEntries(
    Object.entries({ ...doc, ...change }).filter(
      ([, value]) => value !== undefined,
    ),
  )
}

export function gettingEachDocumentOnce<Db extends Pick<Database, 'get'>>(
  db: Db,
): Db {
  const known = new Map<string, Promise<unknown>>()
  return {
    ...db,
    async get(...args: Array<any>) {
      const id: string = args.at(-1)
      const doc = known.get(id) ?? db.get(...args)
      known.set(id, doc)
      return await doc
    },
  }
}

export function readingEachDocumentOnce<Db extends Database>(db: Db) {
  const known = new Map<string, Doc | null>()
  const waiting = new Map<string, { table: string; change: Doc }>()
  let writing: Promise<unknown> = Promise.resolve()
  let writes = 0

  const forget = () => {
    writes++
    known.clear()
  }
  const flush = async (only?: string) => {
    const batch = [...waiting].filter(
      ([, { table }]) => only === undefined || table === only,
    )
    if (batch.length > 0) {
      writes++
      for (const [id] of batch) waiting.delete(id)
      writing = Promise.all([
        writing,
        ...batch.map(([id, { table, change }]) => db.patch(table, id, change)),
      ])
    }
    await writing
  }
  const forgetting =
    (write: (...args: Array<any>) => Promise<void>) =>
    async (...args: Array<any>) => {
      if (isElsewhere(args)) return write(...args)
      await flush()
      forget()
      await write(...args)
      forget()
    }
  const remember = (id: string, doc: Doc | null) => {
    const late = waiting.get(id)?.change
    known.set(id, doc && late ? afterPatch(doc, late) : doc)
  }
  const readingWhatWasWritten = (table: string, query: any): any =>
    new Proxy(query, {
      get(target, name) {
        if (name === Symbol.asyncIterator)
          return async function* () {
            await flush(table)
            yield* target
          }
        const method = target[name]
        if (typeof method !== 'function') return method
        if (READS.includes(name as string))
          return async (...args: Array<any>) => {
            await flush(table)
            const before = writes
            const found = await method.apply(target, args)
            if (writes === before)
              for (const doc of [found].flat())
                if (typeof doc?._id === 'string') remember(doc._id, doc)
            return found
          }
        return (...args: Array<any>) =>
          readingWhatWasWritten(table, method.apply(target, args))
      },
    })

  const patchAtOnce = forgetting(db.patch)

  const own: Database = {
    async get(...args) {
      const id: string = args.at(-1)
      const kept = known.get(id)
      if (kept !== undefined) return kept
      if (waiting.has(id)) await flush()
      const before = writes
      const doc = await db.get(...args)
      if (REMEMBERED_TABLES.includes(args[0]) && writes === before)
        remember(id, doc)
      return doc
    },
    query(table) {
      const query = db.query(table)
      return REMEMBERED_TABLES.includes(table)
        ? readingWhatWasWritten(table, query)
        : query
    },
    async patch(...args) {
      if (!REMEMBERED_TABLES.includes(args[0])) return patchAtOnce(...args)
      const [table, id, change]: [string, string, Doc] = args as never
      writes++
      const stored = asStored(change)
      waiting.set(id, {
        table,
        change: { ...waiting.get(id)?.change, ...stored },
      })
      const doc = known.get(id)
      if (doc) known.set(id, afterPatch(doc, stored))
    },
    replace: forgetting(db.replace),
    delete: forgetting(db.delete),
  }
  return { db: { ...db, ...own } as Db, flush, forget }
}
