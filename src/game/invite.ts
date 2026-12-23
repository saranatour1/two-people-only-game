/** Dashes make a code easy to read out, and keep it text in the address bar. */
export const spacedCode = (code: string) =>
  code.match(/.{1,4}/g)?.join('-') ?? code

export const inviteLink = (code: string) =>
  `${window.location.origin}/?join=${spacedCode(code)}`

/** Accepts whatever got pasted: the code with any spacing, or the whole link. */
export const codeFrom = (pasted: string) =>
  /[?&]join=([\w-]+)/.exec(pasted)?.[1] ?? pasted.trim()
