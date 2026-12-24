export const spacedCode = (code: string) =>
  code.match(/.{1,4}/g)?.join('-') ?? code

export const inviteLink = (code: string) =>
  `${window.location.origin}/?join=${spacedCode(code)}`

export const codeFrom = (pasted: string) =>
  /[?&]join=([\w-]+)/.exec(pasted)?.[1] ?? pasted.trim()
