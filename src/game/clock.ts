/** How far this computer's clock is behind the server's, in milliseconds. */
let behind = 0

/** The server's time. Everything that ends at a stored moment is measured with it. */
export const serverNow = () => Date.now() + behind

/** `time` is what the server answered to a question asked at `askedAt`. */
export function setServerTime(time: number, askedAt: number) {
  // The answer took half of the way there and back.
  behind = time - (askedAt + Date.now()) / 2
}
