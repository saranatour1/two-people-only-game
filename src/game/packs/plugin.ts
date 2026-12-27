import type { Plugin } from 'vite'
import { FLAT_FILES } from './files.ts'

const NAME = 'virtual:packs'
const RESOLVED = `\0${NAME}`
const ASSETS = 'src/assets'

/** Joins small files into one, so a visit makes a few requests instead of about 90. */
export function packs(): Plugin {
  let isBuild = false
  return {
    name: 'packs',
    configResolved(config) {
      isBuild = config.command === 'build'
    },
    resolveId: (id) => (id === NAME ? RESOLVED : undefined),
    async load(id) {
      if (id !== RESOLVED) return
      if (!isBuild || this.environment.name !== 'client')
        return 'export default []'

      const sounds = await this.fs.readdir(`${ASSETS}/sounds`)
      const contents = {
        flat: FLAT_FILES,
        sounds: sounds.sort().map((file) => `/sounds/${file}`),
      }
      const made = await Promise.all(
        Object.entries(contents).map(async ([name, paths]) => {
          const files = await Promise.all(
            paths.map((path) => this.fs.readFile(ASSETS + path)),
          )
          const source = new Uint8Array(
            files.reduce((size, { length }) => size + length, 0),
          )
          let at = 0
          for (const file of files) {
            source.set(file, at)
            at += file.length
          }
          const ref = this.emitFile({
            type: 'asset',
            name: `${name}.pack`,
            source,
          })
          const sizes = paths.map((path, index) => [path, files[index].length])
          return `{url:import.meta.ROLLUP_FILE_URL_${ref},files:${JSON.stringify(sizes)}}`
        }),
      )
      return `export default [${made.join(',')}]`
    },
  }
}
