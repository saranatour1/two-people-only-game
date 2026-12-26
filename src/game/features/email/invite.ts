const KEY = 'email-invite'

export function keepInvite() {
  const code = new URLSearchParams(location.search).get('join')
  if (code) localStorage.setItem(KEY, code)
  else localStorage.removeItem(KEY)
}

export const readInvite = () => localStorage.getItem(KEY) ?? undefined
export const forgetInvite = () => localStorage.removeItem(KEY)
