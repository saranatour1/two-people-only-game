/** Whether a page that you hid or closed elsewhere ended your time online too early. */
export const isCutShort = (
  before: number | null,
  now: number | null,
  isHidden: boolean,
): boolean => before !== null && (now === null || (now < before && !isHidden))
