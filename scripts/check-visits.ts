import assert from 'node:assert/strict'
import fs from 'node:fs'
import { countsVisits, visitArea } from '../src/lib/visits'
import { addDays, areaTotals, buckets, monthsBack, previousTotals, rangeStart, RANGES, totals, type DayRow, type VisitData } from '../src/academy/visitStats'

// what is counted, and where
assert.equal(visitArea('/'), 'home')
assert.equal(visitArea('/academy/'), 'academy')
assert.equal(visitArea('/academy/posts/abc'), 'articles')
assert.equal(visitArea('/academy/admin'), null, 'Admin Studio is not a visit')
assert.equal(visitArea('/library'), 'app')
assert.ok(countsVisits('lingo3.com') && countsVisits('www.lingo3.com'))
assert.ok(!countsVisits('lingo3-git-x.vercel.app') && !countsVisits('localhost'), 'previews share the database and must not count')

// ranges include today
const today = '2026-12-22'
assert.deepEqual(RANGES.map(r => rangeStart(r, today)), ['2026-12-22', '2026-12-16', '2026-11-23', '2026-11-23', '2026-09-23', '2026-06-23', '2025-12-23'])
assert.equal(monthsBack('2027-03-31', 1), '2027-02-28', 'short month')
assert.equal(monthsBack('2027-01-15', 3), '2026-10-15', 'across a year')

// one visitor, two visits and three views every day for two years: totals are countable by hand
const days: DayRow[] = Array.from({ length: 731 }, (_, i) => [addDays(today, i - 730), 1, 2, 3])
const data: VisitData = { today, since: days[0][0], days, areas: [[today, 'home', 5], [addDays(today, -3), 'app', 9], [addDays(today, -40), 'app', 100]] }
assert.deepEqual(totals(days, rangeStart('d7', today), today), { visitors: 7, visits: 14, views: 21 })
assert.equal(previousTotals(data, 'd30')?.visits, 60)
assert.equal(previousTotals(data, 'm12')?.visits, 730)
assert.equal(previousTotals({ ...data, since: addDays(today, -10) }, 'd7'), null, 'no comparison with a period that was not fully counted')
for (const r of RANGES) {
  const steps = buckets(data, r)
  assert.equal(steps.reduce((n, b) => n + b.visits, 0), totals(days, rangeStart(r, today), today).visits, `${r}: chart adds up to the total`)
  assert.equal(steps[0].from, rangeStart(r, today))
  assert.equal(steps.at(-1)!.to, today)
  steps.slice(1).forEach((b, i) => assert.equal(b.from, addDays(steps[i].to, 1), `${r}: no gap or overlap`))
}
assert.equal(buckets({ ...data, today: '2027-03-31' }, 'm12').length, 12)
assert.equal(buckets(data, 'm6').length, 6)
for (const end of [today, '2027-02-28', '2027-05-15', '2027-05-31']) {
  const lengths = buckets({ ...data, today: end }, 'm3').map(b => Math.round((Date.parse(b.to) - Date.parse(b.from)) / 86400000) + 1)
  assert.ok(Math.min(...lengths) >= 4 && Math.max(...lengths) <= 10, `${end}: no stub week (${lengths})`)
}
assert.deepEqual(areaTotals(data, 'd7'), [{ area: 'app', views: 9 }, { area: 'home', views: 5 }])

// privacy promises made on /privacy
const sql = fs.readFileSync('supabase/migrations/20261222100000_site_visits.sql', 'utf8')
assert.match(sql, /delete from public\.site_visit_salts/)
assert.match(sql, /delete from public\.site_visit_seen/)
assert.match(sql, /revoke all on function public\.admin_site_visits\(\) from public, anon/)
assert.ok(!/localStorage|sessionStorage|document\.cookie/.test(fs.readFileSync('src/lib/visits.ts', 'utf8')), 'nothing is stored on the device')
console.log('Visits: areas, real-site guard, seven ranges, comparison, chart steps and privacy rules pass.')
