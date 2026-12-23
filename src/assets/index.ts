const urls = import.meta.glob<string>('./*/**', {
  eager: true,
  query: '?url',
  import: 'default',
})

/**
 * The address of a file in this folder, such as `/models/cat.glb`. The build puts
 * a hash of the contents in it, so a browser downloads the file once and keeps it
 * until it changes. In `public` it would ask the server about it on every visit.
 */
export const asset = (path: string) => urls[`.${path}`] ?? path
