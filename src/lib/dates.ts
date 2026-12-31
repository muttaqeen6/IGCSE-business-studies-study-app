// Dates are local calendar days stored as 'YYYY-MM-DD'. Arithmetic runs in UTC
// so daylight saving changes can never shift a day.

export type ISODate = string
const DAY = 86_400_000

export function toISO(d: Date): ISODate {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const toUTC = (iso: ISODate) => Date.parse(`${iso}T00:00:00Z`)

export function isISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const t = toUTC(s)
  // Rejects dates such as 2027-02-30, which some engines roll over.
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s
}

export const addDays = (iso: ISODate, n: number): ISODate =>
  new Date(toUTC(iso) + n * DAY).toISOString().slice(0, 10)

/** Whole days from a to b. Negative when b is earlier. */
export const daysBetween = (a: ISODate, b: ISODate): number =>
  Math.round((toUTC(b) - toUTC(a)) / DAY)

/** 0 is Sunday and 6 is Saturday. */
export const weekday = (iso: ISODate): number => new Date(toUTC(iso)).getUTCDay()

export const formatDate = (iso: ISODate): string =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(toUTC(iso))

/** Study days from start up to, but not including, end. */
export function countStudyDays(start: ISODate, end: ISODate, studyDays: number[]): number {
  let n = 0
  for (let d = start; d < end; d = addDays(d, 1)) if (studyDays.includes(weekday(d))) n++
  return n
}
