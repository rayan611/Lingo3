/** Pure calculations behind the visitor numbers in Admin Studio. Days are 'YYYY-MM-DD' in Swedish time. */
export type DayRow = [day: string, visitors: number, visits: number, views: number]
export type AreaRow = [day: string, area: string, views: number]
export type VisitData = { today: string; since: string | null; days: DayRow[]; areas: AreaRow[] }

export const RANGES = ['d1', 'd7', 'd30', 'm1', 'm3', 'm6', 'm12'] as const
export type Range = (typeof RANGES)[number]
export type Totals = { visitors: number; visits: number; views: number }
export type Bucket = { from: string; to: string; visits: number }

const DAY = 86400000
const parse = (day: string) => new Date(day + 'T00:00:00Z')
const iso = (d: Date) => d.toISOString().slice(0, 10)
export const addDays = (day: string, n: number) => iso(new Date(parse(day).getTime() + n * DAY))

/** Same date n months earlier; the 31st becomes the last day of a shorter month. */
export function monthsBack(day: string, n: number): string {
  const d = parse(day)
  const lastOfMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n + 1, 0)).getUTCDate()
  return iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, Math.min(d.getUTCDate(), lastOfMonth))))
}

/** First day of a range that ends today (today included). */
export function rangeStart(range: Range, today: string): string {
  const n = Number(range.slice(1))
  return range[0] === 'd' ? addDays(today, 1 - n) : addDays(monthsBack(today, n), 1)
}

const within = (from: string, to: string) => (row: readonly [string, ...unknown[]]) => row[0] >= from && row[0] <= to

export function totals(days: DayRow[], from: string, to: string): Totals {
  const sum = { visitors: 0, visits: 0, views: 0 }
  for (const [, visitors, visits, views] of days.filter(within(from, to))) {
    sum.visitors += visitors
    sum.visits += visits
    sum.views += views
  }
  return sum
}

/** The equally long period just before, or null when counting had not started by its first day. */
export function previousTotals(data: VisitData, range: Range): Totals | null {
  const from = rangeStart(range, data.today)
  const length = Math.round((parse(data.today).getTime() - parse(from).getTime()) / DAY) + 1
  const start = addDays(from, -length)
  return data.since && data.since <= start ? totals(data.days, start, addDays(from, -1)) : null
}

/** Chart steps: days up to a month, weeks for three months, months for six and twelve. */
export function buckets(data: VisitData, range: Range): Bucket[] {
  const from = rangeStart(range, data.today)
  const out: Bucket[] = []
  if (range === 'm6' || range === 'm12') {
    for (let n = Number(range.slice(1)); n > 0; n--) {
      const start = addDays(monthsBack(data.today, n), 1)
      const end = monthsBack(data.today, n - 1)
      out.push({ from: start, to: end, visits: totals(data.days, start, end).visits })
    }
    return out
  }
  const step = range === 'm3' ? 7 : 1
  // Built backwards, so the latest week is complete. One to three left-over days join the first week instead of
  // standing alone, where they would look like a sudden drop.
  for (let end = data.today; end >= from; end = addDays(end, -step)) {
    let start = addDays(end, 1 - step)
    if (start < from || (step > 1 && start > from && start <= addDays(from, 3))) start = from
    out.unshift({ from: start, to: end, visits: totals(data.days, start, end).visits })
    if (start === from) break
  }
  return out
}

export function areaTotals(data: VisitData, range: Range): { area: string; views: number }[] {
  const sums = new Map<string, number>()
  for (const [, area, views] of data.areas.filter(within(rangeStart(range, data.today), data.today)))
    sums.set(area, (sums.get(area) ?? 0) + views)
  return [...sums].map(([area, views]) => ({ area, views })).sort((a, b) => b.views - a.views)
}
