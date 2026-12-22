import { useEffect, useState } from 'react'
import { supabase } from '../auth/supabase'
import type { Locale } from './types'

const PERIODS = ['d30', 'd90', 'all'] as const
const STEPS = ['signed_up', 'started', 'practised', 'second_day', 'week_later'] as const
type Period = (typeof PERIODS)[number]
type Funnel = Record<Period, Record<(typeof STEPS)[number], number>>

const T = {
  en: {
    title: 'From sign-up to coming back',
    periods: { d30: 'Joined in 30 days', d90: 'Joined in 90 days', all: 'Everyone' },
    steps: {
      signed_up: 'Signed up',
      started: 'Added a word or practised',
      practised: 'Practised at least once',
      second_day: 'Practised on two or more days',
      week_later: 'Came back after a week or more'
    },
    note: 'Admins are not counted. Someone who joined less than a week ago cannot be in the last step yet.',
    empty: 'Nobody joined in this period.',
    error: 'These numbers could not be loaded.',
    retry: 'Try again'
  },
  sv: {
    title: 'Från registrering till återkomst',
    periods: { d30: 'Nya på 30 dagar', d90: 'Nya på 90 dagar', all: 'Alla' },
    steps: {
      signed_up: 'Skapade konto',
      started: 'Lade till ett ord eller övade',
      practised: 'Övade minst en gång',
      second_day: 'Övade två eller fler dagar',
      week_later: 'Kom tillbaka efter en vecka eller mer'
    },
    note: 'Administratörer räknas inte. Den som är nyare än en vecka kan inte vara i sista steget än.',
    empty: 'Ingen registrerade sig under perioden.',
    error: 'Siffrorna kunde inte laddas.',
    retry: 'Försök igen'
  },
  fa: {
    title: 'از ثبت‌نام تا برگشتن',
    periods: { d30: 'عضوهای ۳۰ روز اخیر', d90: 'عضوهای ۹۰ روز اخیر', all: 'همه' },
    steps: {
      signed_up: 'ثبت‌نام کردند',
      started: 'لغتی اضافه کردند یا تمرین کردند',
      practised: 'دست‌کم یک بار تمرین کردند',
      second_day: 'در دو روز یا بیشتر تمرین کردند',
      week_later: 'یک هفته بعد یا دیرتر برگشتند'
    },
    note: 'ادمین‌ها شمرده نمی‌شوند. کسی که کمتر از یک هفته پیش عضو شده هنوز نمی‌تواند در مرحلهٔ آخر باشد.',
    empty: 'در این دوره کسی ثبت‌نام نکرده است.',
    error: 'این آمار بارگذاری نشد.',
    retry: 'تلاش دوباره'
  },
  de: {
    title: 'Von der Anmeldung bis zur Rückkehr',
    periods: { d30: 'Neu in 30 Tagen', d90: 'Neu in 90 Tagen', all: 'Alle' },
    steps: {
      signed_up: 'Konto erstellt',
      started: 'Wort hinzugefügt oder geübt',
      practised: 'Mindestens einmal geübt',
      second_day: 'An zwei oder mehr Tagen geübt',
      week_later: 'Nach einer Woche oder später zurück'
    },
    note: 'Admins werden nicht gezählt. Wer erst seit weniger als einer Woche dabei ist, kann noch nicht im letzten Schritt sein.',
    empty: 'In diesem Zeitraum hat sich niemand angemeldet.',
    error: 'Die Zahlen konnten nicht geladen werden.',
    retry: 'Erneut versuchen'
  }
} satisfies Record<Locale, unknown>

const BCP47: Record<Locale, string> = { en: 'en-GB', sv: 'sv-SE', fa: 'fa-IR', de: 'de-DE' }

/** Where new people stop: counts per step, never who they are (Admin Studio opening view). */
export function AcademyFunnel({ locale }: { locale: Locale }) {
  const t = T[locale]
  const [data, setData] = useState<Funnel | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [period, setPeriod] = useState<Period>('all')
  useEffect(() => {
    let active = true
    setFailed(false)
    supabase()
      .rpc('admin_user_funnel')
      .then(
        ({ data, error }) => {
          if (!active) return
          if (error || !data?.all) setFailed(true)
          else setData(data as Funnel)
        },
        () => active && setFailed(true)
      )
    return () => {
      active = false
    }
  }, [attempt])

  const number = (n: number) => new Intl.NumberFormat(BCP47[locale]).format(n)
  const percent = (n: number) => new Intl.NumberFormat(BCP47[locale], { style: 'percent' }).format(n)
  const counts = data?.[period]
  const top = counts?.signed_up ?? 0
  return (
    <section className="academy-admin-overview ac-funnel" aria-label={t.title} aria-busy={!data && !failed}>
      <h3>{t.title}</h3>
      {failed ? (
        <div className="ac-card" role="status">
          <p>{t.error}</p>
          <button type="button" className="ac-btn" onClick={() => setAttempt(n => n + 1)}>
            {t.retry}
          </button>
        </div>
      ) : (
        <div className="ac-card">
          <div className="ac-funnel-periods" role="group" aria-label={t.title}>
            {PERIODS.map(id => (
              <button
                key={id}
                type="button"
                className={'ac-chip-btn' + (period === id ? ' on' : '')}
                aria-pressed={period === id}
                onClick={() => setPeriod(id)}
              >
                {t.periods[id]}
              </button>
            ))}
          </div>
          {counts && top === 0 && <p>{t.empty}</p>}
          {counts && top > 0 && (
            <ol className="ac-funnel-steps">
              {STEPS.map(id => (
                <li key={id}>
                  <span>{t.steps[id]}</span>
                  <span>
                    <strong>{number(counts[id])}</strong> <span className="ac-muted">{percent(counts[id] / top)}</span>
                  </span>
                  <span className="ac-funnel-track" aria-hidden="true">
                    <i style={{ width: `${(counts[id] / top) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ol>
          )}
          <p className="ac-muted">{t.note}</p>
        </div>
      )}
    </section>
  )
}
