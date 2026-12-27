export type Answer<Data> = { key: string; data: Data }

export function afterAnswer<Data>(
  kept: Answer<Data> | null,
  key: string | null,
  state: { status: 'pending' | 'success' | 'error'; data?: Data },
): Answer<Data> | null {
  if (key === null) return null
  if (state.status === 'success') return { key, data: state.data as Data }
  return kept?.key === key ? kept : null
}
