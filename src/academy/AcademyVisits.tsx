import { useEffect, useState } from 'react'
import { supabase } from '../auth/supabase'
import type { Locale } from './types'
import {
  RANGES,
  areaTotals,
  buckets,
  previousTotals,
  rangeStart,
  totals,
  type Bucket,
  type Range,
  type Totals,
  type VisitData
} from './visitStats'

const T = {
  en: {
    title: 'Site visits',
    ranges: { d1: 'Today', d7: '7 days', d30: '30 days', m1: '1 month', m3: '3 months', m6: '6 months', m12: '12 months' },
    visits: 'Visits',
    visitors: 'Visitors',
    views: 'Page views',
    previous: 'Period before:',
    noPrevious: 'No earlier period to compare yet',
    chart: 'Visits over time',
    areas: 'Page views by section',
    area: { home: 'Front page', app: 'App', academy: 'Academy', articles: 'Learning articles' },
    since: 'Counting started',
    note: 'Your own visits as admin and search robots are not counted. A person who comes on several days counts once per day in Visitors.',
    empty: 'No visits counted yet. Numbers appear after the first visitor.',
    error: 'The visitor numbers could not be loaded.',
    retry: 'Try again',
    table: 'Show as table',
    period: 'Period'
  },
  sv: {
    title: 'Besök på sajten',
    ranges: { d1: 'I dag', d7: '7 dagar', d30: '30 dagar', m1: '1 månad', m3: '3 månader', m6: '6 månader', m12: '12 månader' },
    visits: 'Besök',
    visitors: 'Besökare',
    views: 'Sidvisningar',
    previous: 'Perioden innan:',
    noPrevious: 'Ingen tidigare period att jämföra med än',
    chart: 'Besök över tid',
    areas: 'Sidvisningar per del',
    area: { home: 'Startsidan', app: 'Appen', academy: 'Academy', articles: 'Lärartiklar' },
    since: 'Räkningen började',
    note: 'Dina egna besök som admin och sökrobotar räknas inte. Den som kommer flera dagar räknas en gång per dag i Besökare.',
    empty: 'Inga besök räknade än. Siffrorna visas efter den första besökaren.',
    error: 'Besökssiffrorna kunde inte laddas.',
    retry: 'Försök igen',
    table: 'Visa som tabell',
    period: 'Period'
  },
  fa: {
    title: 'آمار بازدید سایت',
    ranges: { d1: 'امروز', d7: '۷ روز', d30: '۳۰ روز', m1: '۱ ماه', m3: '۳ ماه', m6: '۶ ماه', m12: '۱۲ ماه' },
    visits: 'بازدید',
    visitors: 'بازدیدکننده',
    views: 'صفحهٔ دیده‌شده',
    previous: 'دورهٔ قبل:',
    noPrevious: 'هنوز دورهٔ قبلی برای مقایسه نیست',
    chart: 'روند بازدید',
    areas: 'صفحه‌های دیده‌شده در هر بخش',
    area: { home: 'صفحهٔ اول', app: 'اپ', academy: 'آکادمی', articles: 'مطالب آموزشی' },
    since: 'شروع شمارش',
    note: 'بازدیدهای خود شما به‌عنوان ادمین و ربات‌های جستجو شمرده نمی‌شوند. کسی که چند روز بیاید، در «بازدیدکننده» برای هر روز یک بار شمرده می‌شود.',
    empty: 'هنوز بازدیدی ثبت نشده است. آمار پس از اولین بازدیدکننده نمایش داده می‌شود.',
    error: 'آمار بازدید بارگذاری نشد.',
    retry: 'تلاش دوباره',
    table: 'نمایش به صورت جدول',
    period: 'دوره'
  },
  de: {
    title: 'Besuche der Website',
    ranges: { d1: 'Heute', d7: '7 Tage', d30: '30 Tage', m1: '1 Monat', m3: '3 Monate', m6: '6 Monate', m12: '12 Monate' },
    visits: 'Besuche',
    visitors: 'Besucher',
    views: 'Seitenaufrufe',
    previous: 'Zeitraum davor:',
    noPrevious: 'Noch kein früherer Zeitraum zum Vergleich',
    chart: 'Besuche im Zeitverlauf',
    areas: 'Seitenaufrufe nach Bereich',
    area: { home: 'Startseite', app: 'App', academy: 'Academy', articles: 'Lernartikel' },
    since: 'Zählung seit',
    note: 'Deine eigenen Besuche als Admin und Suchroboter werden nicht gezählt. Wer an mehreren Tagen kommt, zählt bei Besucher einmal pro Tag.',
    empty: 'Noch keine Besuche gezählt. Die Zahlen erscheinen nach dem ersten Besuch.',
    error: 'Die Besucherzahlen konnten nicht geladen werden.',
    retry: 'Erneut versuchen',
    table: 'Als Tabelle zeigen',
    period: 'Zeitraum'
  }
} satisfies Record<Locale, unknown>

const BCP47: Record<Locale, string> = { en: 'en-GB', sv: 'sv-SE', fa: 'fa-IR', de: 'de-DE' }
const METRICS: (keyof Totals)[] = ['visits', 'visitors', 'views']

/** Visitor numbers for today, 7 and 30 days and 1, 3, 6 and 12 months (Admin Studio opening view). */
export function AcademyVisits({ locale }: { locale: Locale }) {
  const t = T[locale]
  const [data, setData] = useState<VisitData | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [range, setRange] = useState<Range>('d30')
  const [pointed, setPointed] = useState<Bucket | null>(null)
  useEffect(() => {
    let active = true
    setFailed(false)
    supabase()
      .rpc('admin_site_visits')
      .then(
        ({ data, error }) => {
          if (!active) return
          if (error || !Array.isArray(data?.days)) setFailed(true)
          else setData(data as VisitData)
        },
        () => active && setFailed(true)
      )
    return () => {
      active = false
    }
  }, [attempt])

  const number = (n: number) => new Intl.NumberFormat(BCP47[locale]).format(n)
  const day = (d: string, year = false) =>
    new Intl.DateTimeFormat(BCP47[locale], {
      day: 'numeric',
      month: 'short',
      year: year ? 'numeric' : undefined,
      timeZone: 'UTC'
    }).format(
      new Date(d + 'T00:00:00Z')
    )
  const span = (b: Bucket) => (b.from === b.to ? day(b.from) : `${day(b.from)} – ${day(b.to)}`)

  if (failed)
    return (
      <section className="academy-admin-overview" aria-label={t.title}>
        <h3>{t.title}</h3>
        <div className="ac-card" role="status">
          <p>{t.error}</p>
          <button type="button" className="ac-btn" onClick={() => setAttempt(n => n + 1)}>
            {t.retry}
          </button>
        </div>
      </section>
    )
  const now = data && totals(data.days, rangeStart(range, data.today), data.today)
  const before = data && previousTotals(data, range)
  const steps = data && range !== 'd1' ? buckets(data, range) : []
  const peak = Math.max(1, ...steps.map(b => b.visits))
  const areas = data ? areaTotals(data, range) : []
  const topArea = Math.max(1, ...areas.map(a => a.views))
  return (
    <section className="academy-admin-overview ac-visits" aria-label={t.title} aria-busy={!data}>
      <h3>{t.title}</h3>
      <div className="ac-visits-ranges" role="group" aria-label={t.period}>
        {RANGES.map(id => (
          <button
            key={id}
            type="button"
            className="ac-card ac-visits-range"
            aria-pressed={range === id}
            onClick={() => {
              setRange(id)
              setPointed(null)
            }}
          >
            <span>{t.ranges[id]}</span>
            <strong>{data ? number(totals(data.days, rangeStart(id, data.today), data.today).visits) : '…'}</strong>
          </button>
        ))}
      </div>
      {data && now && (data.days.length === 0 ? (
        <p className="ac-card">{t.empty}</p>
      ) : (
        <div className="ac-card ac-visits-detail">
          <dl className="ac-visits-totals">
            {METRICS.map(key => (
              <div key={key}>
                <dt>{t[key]}</dt>
                <dd>{number(now[key])}</dd>
                {before && (
                  <dd className="ac-muted">
                    {t.previous} {number(before[key])}
                  </dd>
                )}
              </div>
            ))}
          </dl>
          {!before && <p className="ac-muted">{t.noPrevious}</p>}
          {steps.length > 0 && (
            <figure className="ac-visits-chart">
              <figcaption>
                <strong>{t.chart}</strong>
                <span className="ac-muted" aria-live="polite">
                  {pointed ? `${span(pointed)}: ${number(pointed.visits)}` : `${t.visits}: ${number(0)} – ${number(peak)}`}
                </span>
              </figcaption>
              <div className="ac-visits-bars" aria-hidden="true" onPointerLeave={() => setPointed(null)}>
                {steps.map(b => (
                  <div
                    key={b.from}
                    className="ac-visits-step"
                    data-on={pointed?.from === b.from || undefined}
                    onPointerEnter={() => setPointed(b)}
                    onPointerDown={() => setPointed(b)}
                  >
                    <i style={{ height: `${(b.visits / peak) * 100}%` }} />
                  </div>
                ))}
              </div>
              <div className="ac-visits-axis ac-muted" aria-hidden="true">
                <span>{day(steps[0].from, range === 'm12')}</span>
                <span>{day(data.today, range === 'm12')}</span>
              </div>
              <details>
                <summary>{t.table}</summary>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t.period}</th>
                      <th scope="col">{t.visits}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...steps].reverse().map(b => (
                      <tr key={b.from}>
                        <td>{span(b)}</td>
                        <td>{number(b.visits)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </figure>
          )}
          {areas.length > 0 && (
            <div>
              <strong>{t.areas}</strong>
              <ul className="ac-visits-areas">
                {areas.map(({ area, views }) => (
                  <li key={area}>
                    <span>{t.area[area as keyof typeof t.area] ?? area}</span>
                    <span className="ac-visits-track" aria-hidden="true">
                      <i style={{ width: `${(views / topArea) * 100}%` }} />
                    </span>
                    <span>{number(views)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ))}
      {data && (
        <p className="ac-muted">
          {data.since && `${t.since}: ${day(data.since, true)}. `}
          {t.note}
        </p>
      )}
    </section>
  )
}
