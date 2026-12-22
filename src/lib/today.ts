/**
 * The Today screen's numbers. A day counts when the learner graded a word in the App or finished something in
 * Academy's daily practice, so the two share one streak. Days are 'YYYY-MM-DD' in the learner's own time zone.
 */
export function dayOf(at: number | Date): string {
  const d = new Date(at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Calendar arithmetic, not milliseconds: a day is 23 or 25 hours twice a year. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return dayOf(new Date(y, m - 1, d + n))
}

/** Days in a row up to today. Today not being done yet does not break it. */
export function streakOf(days: ReadonlySet<string>, today: string): number {
  let day = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(day)) {
    n++
    day = addDays(day, -1)
  }
  return n
}

/** The last seven days, oldest first, ending today. */
export function lastWeek(days: ReadonlySet<string>, today: string): { day: string; done: boolean }[] {
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((day) => ({ day, done: days.has(day) }))
}
