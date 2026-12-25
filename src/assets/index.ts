const urls = import.meta.glob<string>(['./*/**', '!./map/*/**'], {
  eager: true,
  query: '?url',
  import: 'default',
})

export const asset = (path: string) => urls[`.${path}`] ?? path
