import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { authConfigured, supabase } from '../auth/supabase'
import { db } from '../db/db'
import { activeTargets, type Settings } from '../db/types'
import { navigateProduct } from '../lib/productNavigation'
import { dayOf, lastWeek, streakOf } from '../lib/today'
import type { UiLocale } from '../academy/preferences'

const T = {
  en: {
    hello: 'Hi {name}',
    title: 'Today',
    streak: 'days in a row',
    streakNone: 'Do one thing today to start a streak.',
    week: 'Last seven days',
    review: 'Review your words',
    reviewLeft: '{n} words waiting',
    reviewDone: 'Nothing more to review today',
    noWords: 'You have no words yet',
    practice: "Today's practice",
    practiceBody: 'Swedish sentences, reading and grammar at your level, from 10 minutes',
    practiceDone: 'Done for today',
    add: 'Add a word',
    addBody: 'Something you heard or read today',
    start: 'Start',
    open: 'Open',
    more: 'Practise more',
    setup: 'Set up my words',
    all: 'All done for today. See you tomorrow!',
    language: 'Language of this screen',
    done: 'done',
    notDone: 'not done'
  },
  sv: {
    hello: 'Hej {name}',
    title: 'I dag',
    streak: 'dagar i rad',
    streakNone: 'Gör en sak i dag för att börja en svit.',
    week: 'Senaste sju dagarna',
    review: 'Repetera dina ord',
    reviewLeft: '{n} ord väntar',
    reviewDone: 'Inget mer att repetera i dag',
    noWords: 'Du har inga ord än',
    practice: 'Dagens övning',
    practiceBody: 'Svenska meningar, läsning och grammatik på din nivå, från 10 minuter',
    practiceDone: 'Klart för i dag',
    add: 'Lägg till ett ord',
    addBody: 'Något du hörde eller läste i dag',
    start: 'Starta',
    open: 'Öppna',
    more: 'Öva mer',
    setup: 'Gör i ordning mina ord',
    all: 'Allt klart för i dag. Vi ses i morgon!',
    language: 'Språk på den här sidan',
    done: 'klart',
    notDone: 'inte klart'
  },
  fa: {
    hello: 'سلام {name}',
    title: 'امروز',
    streak: 'روز پشت سر هم',
    streakNone: 'امروز یک کار انجام بده تا روزهای پشت سر هم شروع شود.',
    week: 'هفت روز گذشته',
    review: 'مرور لغت‌ها',
    reviewLeft: '{n} لغت منتظر توست',
    reviewDone: 'امروز مرور دیگری نمانده',
    noWords: 'هنوز لغتی نداری',
    practice: 'تمرین امروز',
    practiceBody: 'جمله، متن و گرامر سوئدی در سطح خودت، از ۱۰ دقیقه',
    practiceDone: 'امروز انجام شد',
    add: 'افزودن لغت',
    addBody: 'چیزی که امروز شنیدی یا خواندی',
    start: 'شروع',
    open: 'باز کردن',
    more: 'تمرین بیشتر',
    setup: 'آماده کردن لغت‌ها',
    all: 'کار امروز تمام شد. تا فردا!',
    language: 'زبان این صفحه',
    done: 'انجام شد',
    notDone: 'انجام نشد'
  },
  de: {
    hello: 'Hallo {name}',
    title: 'Heute',
    streak: 'Tage in Folge',
    streakNone: 'Mach heute eine Sache, um eine Serie zu beginnen.',
    week: 'Letzte sieben Tage',
    review: 'Wörter wiederholen',
    reviewLeft: '{n} Wörter warten',
    reviewDone: 'Heute gibt es nichts mehr zu wiederholen',
    noWords: 'Du hast noch keine Wörter',
    practice: 'Heutige Übung',
    practiceBody: 'Schwedische Sätze, Lesen und Grammatik auf deinem Niveau, ab 10 Minuten',
    practiceDone: 'Für heute erledigt',
    add: 'Wort hinzufügen',
    addBody: 'Etwas, das du heute gehört oder gelesen hast',
    start: 'Starten',
    open: 'Öffnen',
    more: 'Mehr üben',
    setup: 'Meine Wörter einrichten',
    all: 'Alles für heute erledigt. Bis morgen!',
    language: 'Sprache dieser Seite',
    done: 'erledigt',
    notDone: 'nicht erledigt'
  }
} satisfies Record<UiLocale, unknown>

const BCP47: Record<UiLocale, string> = { en: 'en-GB', sv: 'sv-SE', fa: 'fa-IR', de: 'de-DE' }

/** Days with finished daily practice, from the account. Offline or signed out it is simply not counted. */
function usePracticeDays(userId: string | null): ReadonlySet<string> {
  const [days, setDays] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => {
    if (!userId || !authConfigured) return
    let live = true
    const load = async () => {
      try {
        const { data } = await supabase()
          .from('practice_items')
          .select('id,payload')
          .eq('user_id', userId)
          .eq('kind', 'session')
          .order('id', { ascending: false })
          .limit(400)
        if (live && data)
          setDays(new Set(data.filter(r => (r.payload as { done?: number })?.done).map(r => String(r.id))))
      } catch {
        /* the App's own reviews still count */
      }
    }
    void load()
    return () => {
      live = false
    }
  }, [userId])
  return days
}

/** The screen the App opens on: what is left today, one button for the next thing, and the days in a row. */
export function Today({
  settings,
  userId,
  left,
  locale,
  onLocale,
  onReview,
  onAdd,
  onSetup
}: {
  settings: Settings
  userId: string | null
  /** Words still to grade today, within the daily limits; null while counting. */
  left: number | null
  locale: UiLocale
  onLocale: (locale: UiLocale) => void
  onReview: () => void
  onAdd: () => void
  onSetup: () => void
}) {
  const t = T[locale]
  const today = dayOf(Date.now())
  const practiceDays = usePracticeDays(userId)
  const local = useLiveQuery(async () => {
    const [times, words] = await Promise.all([
      db.reviewLog.orderBy('reviewedAt').uniqueKeys(),
      db.concepts.filter(c => !c.deletedAt).count()
    ])
    return { days: times.map(x => dayOf(Number(x))), words }
  }, [])
  if (!local || left === null) return <div className="panel muted">…</div>

  const days = new Set([...local.days, ...practiceDays])
  const streak = streakOf(days, today)
  const number = (n: number) => new Intl.NumberFormat(BCP47[locale]).format(n)
  const weekday = (day: string, style: 'narrow' | 'long') =>
    new Intl.DateTimeFormat(BCP47[locale], { weekday: style }).format(new Date(day + 'T12:00:00'))

  // The daily practice exists for Swedish only (D-13).
  const practises = activeTargets(settings).includes('sv')
  const practiceDone = practiceDays.has(today)
  const next = local.words === 0 ? 'setup' : left > 0 ? 'review' : practises && !practiceDone ? 'practice' : null
  const practice = () => navigateProduct('/academy/practice')

  return (
    <section className="today" dir={locale === 'fa' ? 'rtl' : 'ltr'} lang={locale} aria-labelledby="today-title">
      <div className="panel today-head">
        <div className="today-title">
          <div>
            {settings.displayName && <p className="muted">{t.hello.replace('{name}', settings.displayName)}</p>}
            <h2 id="today-title">{t.title}</h2>
          </div>
          <select aria-label={t.language} value={locale} onChange={e => onLocale(e.target.value as UiLocale)}>
            <option value="en">English</option>
            <option value="sv">Svenska</option>
            <option value="de">Deutsch</option>
            <option value="fa">فارسی</option>
          </select>
        </div>
        <p className="today-streak">
          {streak > 0 ? (
            <>
              <strong>{number(streak)}</strong> {t.streak}
            </>
          ) : (
            t.streakNone
          )}
        </p>
        <ol className="today-week" aria-label={t.week}>
          {lastWeek(days, today).map(({ day, done }) => (
            <li key={day} data-done={done || undefined} aria-current={day === today ? 'date' : undefined}>
              <span className="sr-only">{`${weekday(day, 'long')}: ${done ? t.done : t.notDone}`}</span>
              <span aria-hidden="true">{weekday(day, 'narrow')}</span>
              <i aria-hidden="true">{done ? '✓' : ''}</i>
            </li>
          ))}
        </ol>
        {next === null && <p role="status">{t.all}</p>}
      </div>

      <ul className="today-steps">
        <Step
          title={t.review}
          body={
            local.words === 0
              ? t.noWords
              : left > 0
                ? t.reviewLeft.replace('{n}', number(left))
                : t.reviewDone
          }
          done={local.words > 0 && left === 0}
          action={local.words === 0 ? t.setup : left > 0 ? t.start : null}
          primary={next === 'setup' || next === 'review'}
          onAction={local.words === 0 ? onSetup : onReview}
        />
        {practises && (
          <Step
            title={t.practice}
            body={practiceDone ? t.practiceDone : t.practiceBody}
            done={practiceDone}
            action={practiceDone ? t.more : t.start}
            primary={next === 'practice'}
            onAction={practice}
          />
        )}
        <Step title={t.add} body={t.addBody} done={null} action={t.open} primary={false} onAction={onAdd} />
      </ul>
    </section>
  )
}

function Step({
  title,
  body,
  done,
  action,
  primary,
  onAction
}: {
  title: string
  body: string
  /** null for something that is never finished, like adding words. */
  done: boolean | null
  action: string | null
  primary: boolean
  onAction: () => void
}) {
  return (
    <li className="panel today-step" data-done={done || undefined}>
      <span className={done === null ? 'today-check is-add' : 'today-check'} aria-hidden="true">
        {done === null ? '+' : done ? '✓' : ''}
      </span>
      <div>
        <h3>{title}</h3>
        <p className="muted small">{body}</p>
      </div>
      {action && (
        <button type="button" className={primary ? 'primary' : undefined} aria-label={`${action}: ${title}`} onClick={onAction}>
          {action}
        </button>
      )}
    </li>
  )
}
