import packs from 'virtual:packs'
import type { LoadingManager } from 'three'
import { asset } from '~/assets'
import { readPack } from './read'
import type { Pack } from './read'

const packOf = new Map(
  packs.flatMap((pack) =>
    pack.files.map(([path]) => [asset(path), { pack, path }] as const),
  ),
)
const opened = new Map<Pack, ReturnType<typeof readPack>>()

/** The file from its pack, or null if it has none or the pack did not load. */
async function unpack(
  url: string,
  priority: RequestPriority,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const found = packOf.get(url)
  if (!found) return null
  const { pack, path } = found
  let files = opened.get(pack)
  if (!files) {
    files = readPack(pack, () => fetch(pack.url, { priority }))
    opened.set(pack, files)
  }
  try {
    return await files.get(path)!
  } catch (problem) {
    console.warn('Fetching a file without its pack', path, problem)
    return null
  }
}

export async function bytesOf(url: string): Promise<ArrayBuffer> {
  const unpacked = await unpack(url, 'low')
  if (unpacked) return unpacked.buffer
  const answer = await fetch(url, { priority: 'low' })
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`)
  return answer.arrayBuffer()
}

/** Calls `load` with an address for the file, and `done` lets go of it. */
export function fromPack(
  manager: LoadingManager,
  url: string,
  load: (from: string, done: () => void) => void,
) {
  if (!packOf.has(url)) return load(url, () => undefined)
  manager.itemStart(url)
  void unpack(url, 'high').then((bytes) => {
    if (bytes) {
      const type = url.endsWith('.webp') ? 'image/webp' : ''
      const local = URL.createObjectURL(new Blob([bytes], { type }))
      load(local, () => URL.revokeObjectURL(local))
    } else load(url, () => undefined)
    manager.itemEnd(url)
  })
}
