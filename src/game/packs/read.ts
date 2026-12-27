export type Pack = {
  url: string
  files: ReadonlyArray<readonly [path: string, size: number]>
}

/** Hands out each file of a pack as soon as its last byte is in. */
export function readPack(
  { files }: Pack,
  fetchPack: () => Promise<Response>,
): Map<string, Promise<Uint8Array<ArrayBuffer>>> {
  const waiting: Array<{
    bytes: Uint8Array<ArrayBuffer>
    done: (bytes: Uint8Array<ArrayBuffer>) => void
    fail: (problem: unknown) => void
  }> = []
  const arriving = new Map(
    files.map(([path, size]) => {
      const file = new Promise<Uint8Array<ArrayBuffer>>((done, fail) => {
        waiting.push({ bytes: new Uint8Array(size), done, fail })
      })
      file.catch(() => undefined)
      return [path, file]
    }),
  )

  const read = async () => {
    const answer = await fetchPack()
    if (!answer.ok || !answer.body) throw new Error(`Pack: ${answer.status}`)
    const reader = answer.body.getReader()
    let filled = 0
    // Read to the very end, or the browser does not keep the pack.
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      let used = 0
      while (used < value.length && waiting.length) {
        const [file] = waiting
        const part = value.subarray(used, used + file.bytes.length - filled)
        file.bytes.set(part, filled)
        used += part.length
        filled += part.length
        if (filled < file.bytes.length) break
        waiting.shift()
        file.done(file.bytes)
        filled = 0
      }
    }
    if (waiting.length) throw new Error('The pack ended early')
  }
  read().catch((problem: unknown) => {
    for (const { fail } of waiting.splice(0)) fail(problem)
  })
  return arriving
}
