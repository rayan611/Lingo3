import { useState } from 'react'
import { LANGS, LANGUAGES, type Lang } from '../db/langs'
import { a1Pack } from '../seed/packs/a1'
import type { UiLocale } from '../academy/preferences'
import { buildDemo, levelFromScore, saveHandoff, type DemoQuestion } from '../onboarding/firstRun'

const T = {
  en: {
    title: 'Try it now, no account needed',
    body: 'Six quick words, about a minute. Which language?',
    start: 'Start',
    meaning: 'What does this mean?',
    word: 'How do you say this?',
    right: 'Right!',
    wrong: 'The answer is',
    next: 'Next',
    finish: 'See result',
    result: 'You got {n} of {of} right',
    after: 'Create a free account and we set up your first word list and a daily goal from this. Each word then comes back just before you would forget it.',
    create: 'Create a free account',
    open: 'Continue to the app',
    again: 'Try again'
  },
  sv: {
    title: 'Prova nu, utan konto',
    body: 'Sex snabba ord, ungefär en minut. Vilket språk?',
    start: 'Starta',
    meaning: 'Vad betyder det här?',
    word: 'Hur säger man det här?',
    right: 'Rätt!',
    wrong: 'Rätt svar är',
    next: 'Nästa',
    finish: 'Visa resultat',
    result: 'Du fick {n} av {of} rätt',
    after: 'Skapa ett gratis konto så gör vi i ordning din första ordlista och ett dagligt mål utifrån det här. Varje ord kommer sedan tillbaka precis innan du hinner glömma det.',
    create: 'Skapa ett gratis konto',
    open: 'Fortsätt till appen',
    again: 'Försök igen'
  },
  fa: {
    title: 'همین حالا امتحان کن، بدون حساب',
    body: 'شش لغت کوتاه، حدود یک دقیقه. کدام زبان؟',
    start: 'شروع',
    meaning: 'معنی این چیست؟',
    word: 'این را چطور می‌گویند؟',
    right: 'درست است!',
    wrong: 'جواب درست:',
    next: 'بعدی',
    finish: 'دیدن نتیجه',
    result: '{n} جواب از {of} درست بود',
    after: 'یک حساب رایگان بساز تا بر همین اساس اولین فهرست لغت و هدف روزانه‌ات را آماده کنیم. بعد هر لغت درست پیش از آنکه فراموشش کنی برمی‌گردد.',
    create: 'ساخت حساب رایگان',
    open: 'ادامه در اپ',
    again: 'دوباره امتحان کن'
  },
  de: {
    title: 'Jetzt ausprobieren, ohne Konto',
    body: 'Sechs kurze Wörter, etwa eine Minute. Welche Sprache?',
    start: 'Starten',
    meaning: 'Was bedeutet das?',
    word: 'Wie sagt man das?',
    right: 'Richtig!',
    wrong: 'Richtig ist',
    next: 'Weiter',
    finish: 'Ergebnis ansehen',
    result: '{n} von {of} richtig',
    after: 'Erstelle ein kostenloses Konto, und wir richten daraus deine erste Wortliste und ein Tagesziel ein. Jedes Wort kommt dann zurück, kurz bevor du es vergisst.',
    create: 'Kostenloses Konto erstellen',
    open: 'Weiter zur App',
    again: 'Noch einmal'
  }
} satisfies Record<UiLocale, unknown>

const digits = (n: number, locale: UiLocale) => new Intl.NumberFormat(locale).format(n)

/** Six words to answer on the front page before anyone is asked for an e-mail address. */
export function TryDemo({
  locale,
  signedIn,
  onContinue
}: {
  locale: UiLocale
  signedIn: boolean
  onContinue: () => void
}) {
  const t = T[locale]
  const [picked, setPicked] = useState<Lang>('sv')
  // Someone reading Swedish is offered another language, not their own.
  const target: Lang = picked === locale ? (locale === 'en' ? 'sv' : 'en') : picked
  const [questions, setQuestions] = useState<DemoQuestion[] | null>(null)
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const tag = (lang: Lang) => ({ lang: LANGUAGES[lang].bcp47, dir: LANGUAGES[lang].rtl ? 'rtl' : 'ltr' })

  function start() {
    setQuestions(buildDemo(a1Pack.rows, locale, target))
    setIndex(0)
    setChosen(null)
    setCorrect(0)
  }

  if (!questions)
    return (
      <section className="front-try" aria-labelledby="front-try-title">
        <h2 id="front-try-title">{t.title}</h2>
        <p>{t.body}</p>
        <div className="front-try-langs" role="group" aria-label={t.body}>
          {LANGS.filter(l => l !== locale).map(l => (
            <button key={l} type="button" aria-pressed={l === target} onClick={() => setPicked(l)} {...tag(l)}>
              {LANGUAGES[l].native}
            </button>
          ))}
        </div>
        <button type="button" className="front-try-go" onClick={start}>
          {t.start}
        </button>
      </section>
    )

  if (index >= questions.length)
    return (
      <section className="front-try" aria-live="polite">
        <h2>
          {t.result.replace('{n}', digits(correct, locale)).replace('{of}', digits(questions.length, locale))}
        </h2>
        <p>{t.after}</p>
        <div className="front-try-actions">
          <button
            type="button"
            className="front-try-go"
            onClick={() => {
              saveHandoff({ native: locale, target, level: levelFromScore(correct) })
              onContinue()
            }}
          >
            {signedIn ? t.open : t.create}
          </button>
          <button type="button" className="front-try-again" onClick={() => setQuestions(null)}>
            {t.again}
          </button>
        </div>
      </section>
    )

  const q = questions[index]
  return (
    <section className="front-try" aria-labelledby="front-try-q">
      <progress max={questions.length} value={index + (chosen === null ? 0 : 1)} aria-hidden="true" />
      <p id="front-try-q">
        {digits(index + 1, locale)}/{digits(questions.length, locale)} · {q.answerLang === locale ? t.meaning : t.word}
      </p>
      <p className="front-try-word">
        <bdi {...tag(q.promptLang)}>{q.prompt}</bdi>
      </p>
      <div className="front-try-options">
        {q.options.map((option, i) => (
          <button
            key={option}
            type="button"
            disabled={chosen !== null}
            data-state={chosen === null ? undefined : i === q.answer ? 'right' : i === chosen ? 'wrong' : 'other'}
            onClick={() => {
              setChosen(i)
              if (i === q.answer) setCorrect(n => n + 1)
            }}
            {...tag(q.answerLang)}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="front-try-foot">
        <p role="status">
          {chosen !== null &&
            (chosen === q.answer ? (
              t.right
            ) : (
              <>
                {t.wrong} <bdi {...tag(q.answerLang)}>{q.options[q.answer]}</bdi>
              </>
            ))}
        </p>
        {chosen !== null && (
          <button
            type="button"
            className="front-try-go"
            autoFocus
            onClick={() => {
              setChosen(null)
              setIndex(n => n + 1)
            }}
          >
            {index + 1 === questions.length ? t.finish : t.next}
          </button>
        )}
      </div>
    </section>
  )
}
