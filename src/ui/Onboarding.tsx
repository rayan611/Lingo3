import { useState } from 'react'
import { saveSettings } from '../db/db'
import { LANGS, LANG_NATIVE_NAMES, LANG_BCP47, DEFAULT_SETTINGS, type Lang, type Settings } from '../db/types'
import { installPack, packById } from '../seed/install'
import type { UiLocale } from '../academy/preferences'
import { DAILY_GOALS, PACKS_FOR, markSetupDone, readHandoff, type StartLevel } from '../onboarding/firstRun'

const MAX_TARGETS = 3

const T = {
  en: {
    step: 'Step {n} of 3',
    langs: 'Which languages?',
    native: 'I understand best',
    learning: 'I am learning (up to three)',
    level: 'Where do you start?',
    levels: {
      new: ['From the beginning', '100 first words: greetings, verbs, home and street'],
      some: ['I know the basics', '100 words for the next step (A2)'],
      own: ['I have my own words', 'Start with an empty list and add your own']
    },
    goal: 'How many new words a day?',
    goalNote: 'Words you have met before come back on their own. You can change this in Settings.',
    words: 'words',
    calm: 'Calm',
    steady: 'Steady',
    fast: 'Fast',
    back: 'Back',
    next: 'Next',
    finish: 'Start learning',
    working: 'Preparing your words…',
    skip: 'Skip',
    error: 'That did not work. Try again.'
  },
  sv: {
    step: 'Steg {n} av 3',
    langs: 'Vilka språk?',
    native: 'Jag förstår bäst',
    learning: 'Jag lär mig (högst tre)',
    level: 'Var börjar du?',
    levels: {
      new: ['Från början', '100 första ord: hälsningar, verb, hem och gata'],
      some: ['Jag kan grunderna', '100 ord för nästa steg (A2)'],
      own: ['Jag har egna ord', 'Börja med en tom lista och lägg till dina egna']
    },
    goal: 'Hur många nya ord om dagen?',
    goalNote: 'Ord du redan mött kommer tillbaka av sig själva. Du kan ändra det här i inställningarna.',
    words: 'ord',
    calm: 'Lugnt',
    steady: 'Lagom',
    fast: 'Snabbt',
    back: 'Tillbaka',
    next: 'Nästa',
    finish: 'Börja lära',
    working: 'Förbereder dina ord…',
    skip: 'Hoppa över',
    error: 'Det gick inte. Försök igen.'
  },
  fa: {
    step: 'مرحلهٔ {n} از ۳',
    langs: 'کدام زبان‌ها؟',
    native: 'زبانی که بهتر می‌فهمم',
    learning: 'زبانی که یاد می‌گیرم (تا سه زبان)',
    level: 'از کجا شروع می‌کنی؟',
    levels: {
      new: ['از صفر', '۱۰۰ لغت اول: سلام و احوال‌پرسی، فعل‌ها، خانه و خیابان'],
      some: ['مقدمات را بلدم', '۱۰۰ لغت برای قدم بعدی (A2)'],
      own: ['لغت‌های خودم را دارم', 'با فهرست خالی شروع کن و لغت‌های خودت را اضافه کن']
    },
    goal: 'روزی چند لغت تازه؟',
    goalNote: 'لغت‌هایی که قبلاً دیده‌ای خودشان برای مرور برمی‌گردند. این عدد را در تنظیمات می‌شود عوض کرد.',
    words: 'لغت',
    calm: 'آرام',
    steady: 'متوسط',
    fast: 'سریع',
    back: 'قبلی',
    next: 'بعدی',
    finish: 'شروع یادگیری',
    working: 'در حال آماده کردن لغت‌ها…',
    skip: 'رد کردن',
    error: 'انجام نشد. دوباره امتحان کن.'
  },
  de: {
    step: 'Schritt {n} von 3',
    langs: 'Welche Sprachen?',
    native: 'Am besten verstehe ich',
    learning: 'Ich lerne (bis zu drei)',
    level: 'Wo fängst du an?',
    levels: {
      new: ['Ganz am Anfang', '100 erste Wörter: Begrüßung, Verben, Haus und Straße'],
      some: ['Ich kann die Grundlagen', '100 Wörter für den nächsten Schritt (A2)'],
      own: ['Ich habe eigene Wörter', 'Mit einer leeren Liste beginnen und eigene hinzufügen']
    },
    goal: 'Wie viele neue Wörter am Tag?',
    goalNote: 'Wörter, die du schon kennst, kommen von selbst zurück. Das lässt sich in den Einstellungen ändern.',
    words: 'Wörter',
    calm: 'Ruhig',
    steady: 'Stetig',
    fast: 'Schnell',
    back: 'Zurück',
    next: 'Weiter',
    finish: 'Loslegen',
    working: 'Deine Wörter werden vorbereitet…',
    skip: 'Überspringen',
    error: 'Das hat nicht geklappt. Versuche es noch einmal.'
  }
} satisfies Record<UiLocale, unknown>

/** What to preselect: the try-out's answers, then languages the account already chose, then the screen's language. */
function firstChoice(settings: Settings, locale: UiLocale): { native: Lang; targets: Lang[]; level: StartLevel } {
  const demo = readHandoff()
  if (demo) return { native: demo.native, targets: [demo.target], level: demo.level }
  const untouched =
    settings.nativeLang === DEFAULT_SETTINGS.nativeLang &&
    settings.targetLangs.join() === DEFAULT_SETTINGS.targetLangs.join()
  if (!untouched) return { native: settings.nativeLang, targets: settings.targetLangs, level: 'new' }
  return { native: locale, targets: [locale === 'sv' ? 'en' : 'sv'], level: 'new' }
}

/** Three questions for an account with no words yet: languages, starting point, daily goal. */
export function Onboarding({
  settings,
  userId,
  locale,
  onDone
}: {
  settings: Settings
  userId: string | null
  locale: UiLocale
  onDone: (level: StartLevel | null) => void
}) {
  const t = T[locale]
  const [first] = useState(() => firstChoice(settings, locale))
  const [step, setStep] = useState(1)
  const [native, setNative] = useState<Lang>(first.native)
  const [targets, setTargets] = useState<Lang[]>(first.targets)
  const [level, setLevel] = useState<StartLevel>(first.level)
  const [goal, setGoal] = useState<number>(DAILY_GOALS[1])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const number = (n: number) => new Intl.NumberFormat(locale).format(n)

  async function finish() {
    setBusy(true)
    setFailed(false)
    try {
      const chosen = {
        nativeLang: native,
        targetLangs: targets,
        activeLangs: targets,
        dailyNewLimit: goal,
        typedLang: settings.typedLang && targets.includes(settings.typedLang) ? settings.typedLang : undefined
      }
      await saveSettings(chosen)
      for (const id of PACKS_FOR[level]) {
        const pack = packById(id)
        if (pack) await installPack(pack, { ...settings, ...chosen })
      }
      markSetupDone(userId)
      onDone(level)
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <section className="panel setup" dir={locale === 'fa' ? 'rtl' : 'ltr'} lang={locale} aria-labelledby="setup-title">
      <div className="setup-top">
        <span className="muted small">{t.step.replace('{n}', number(step))}</span>
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={() => {
            markSetupDone(userId)
            onDone(null)
          }}
        >
          {t.skip}
        </button>
      </div>
      <progress max={3} value={step} aria-hidden="true" />
      <h2 id="setup-title">{step === 1 ? t.langs : step === 2 ? t.level : t.goal}</h2>

      {step === 1 && (
        <>
          <label className="field">
            <span>{t.native}</span>
            <select
              value={native}
              onChange={e => {
                const next = e.target.value as Lang
                setNative(next)
                setTargets(list => list.filter(l => l !== next))
              }}
            >
              {LANGS.map(l => (
                <option key={l} value={l}>
                  {LANG_NATIVE_NAMES[l]}
                </option>
              ))}
            </select>
          </label>
          <p id="setup-learning">{t.learning}</p>
          <div className="setup-chips" role="group" aria-labelledby="setup-learning">
            {LANGS.filter(l => l !== native).map(l => {
              const on = targets.includes(l)
              return (
                <button
                  key={l}
                  type="button"
                  className="setup-choice"
                  lang={LANG_BCP47[l]}
                  aria-pressed={on}
                  disabled={!on && targets.length >= MAX_TARGETS}
                  onClick={() => setTargets(list => (on ? list.filter(x => x !== l) : [...list, l]))}
                >
                  {LANG_NATIVE_NAMES[l]}
                </button>
              )
            })}
          </div>
        </>
      )}

      {step === 2 && (
        <div className="setup-list" role="group" aria-labelledby="setup-title">
          {(Object.keys(PACKS_FOR) as StartLevel[]).map(id => (
            <button
              key={id}
              type="button"
              className="setup-choice"
              aria-pressed={level === id}
              onClick={() => setLevel(id)}
            >
              <strong>{t.levels[id][0]}</strong>
              <span className="muted small">{t.levels[id][1]}</span>
            </button>
          ))}
        </div>
      )}

      {step === 3 && (
        <>
          <div className="setup-goals" role="group" aria-labelledby="setup-title">
            {DAILY_GOALS.map((n, i) => (
              <button
                key={n}
                type="button"
                className="setup-choice"
                aria-pressed={goal === n}
                onClick={() => setGoal(n)}
              >
                <strong>
                  {number(n)} {t.words}
                </strong>
                <span className="muted small">{[t.calm, t.steady, t.fast][i]}</span>
              </button>
            ))}
          </div>
          <p className="muted small">{t.goalNote}</p>
        </>
      )}

      {failed && (
        <p className="error-text" role="alert">
          {t.error}
        </p>
      )}
      <div className="setup-actions">
        {step > 1 && (
          <button type="button" disabled={busy} onClick={() => setStep(n => n - 1)}>
            {t.back}
          </button>
        )}
        <button
          type="button"
          className="primary big"
          disabled={busy || targets.length === 0}
          onClick={() => (step < 3 ? setStep(n => n + 1) : void finish())}
        >
          {busy ? t.working : step < 3 ? t.next : t.finish}
        </button>
      </div>
    </section>
  )
}
