import { convexToJson, jsonToConvex } from 'convex/values'
import type { Value } from 'convex/values'

const REMEMBERED_TABLES = ['households', 'users']

type Doc = Record<string, unknown>
type Database = {
  get: (...args: Array<any>) => Promise<any>
  patch: (...args: Array<any>) => Promise<void>
  replace: (...args: Array<any>) => Promise<void>
  delete: (...args: Array<any>) => Promise<void>
}

function asStoredAfterPatch(doc: Doc, change: Doc): Doc {
  const after = { ...doc }
  for (const [name, value] of Object.entries(change)) {
    if (value === undefined) delete after[name]
    else after[name] = jsonToConvex(convexToJson(value as Value))
  }
  return after
}

export function readingEachDocumentOnce<Db extends Database>(db: Db) {
  const known = new Map<string, Doc | null>()
  let writes = 0
  const forget = () => {
    writes++
    known.clear()
  }
  const forgetting =
    (write: (...args: Array<any>) => Promise<void>) =>
    async (...args: Array<any>) => {
      forget()
      await write(...args)
      forget()
    }
  const own: Database = {
    async get(...args) {
      const id: string = args.at(-1)
      const kept = known.get(id)
      if (kept !== undefined) return kept
      const before = writes
      const doc = await db.get(...args)
      if (REMEMBERED_TABLES.includes(args[0]) && writes === before)
        known.set(id, doc)
      return doc
    },
    async patch(...args) {
      const [id, change]: [string, Doc] = args.slice(-2) as [string, Doc]
      writes++
      await db.patch(...args)
      const doc = known.get(id)
      if (doc) known.set(id, asStoredAfterPatch(doc, change))
    },
    replace: forgetting(db.replace),
    delete: forgetting(db.delete),
  }
  return { db: { ...db, ...own } as Db, forget }
}
