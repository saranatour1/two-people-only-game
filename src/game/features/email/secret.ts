const KEY = 'email-secret'

export const keepSecret = (secret: string) => localStorage.setItem(KEY, secret)
export const readSecret = () => localStorage.getItem(KEY)
export const forgetSecret = () => localStorage.removeItem(KEY)
