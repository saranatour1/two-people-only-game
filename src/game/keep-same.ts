export function keepSame<Parts extends object>() {
  let last: Parts | undefined
  let kept: Parts | undefined
  return (next: Parts): Parts => {
    if (next === last && kept) return kept
    const parts = { ...next }
    for (const key of Object.keys(next) as Array<keyof Parts>) {
      const before = kept?.[key]
      if (JSON.stringify(before) === JSON.stringify(next[key]))
        parts[key] = before as Parts[keyof Parts]
    }
    last = next
    kept = parts
    return parts
  }
}
