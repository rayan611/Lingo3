import { useEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from './types'
import { speak } from '../lib/speak'
import {
  LEVELS,
  MINUTES,
  PLAN,
  RULE_TYPES,
  ROADMAP,
  STEP_SKILL,
  addMistake,
  dayKey,
  isDue,
  mergeWords,
  nextTopics,
  normalise,
  pickWords,
  planKinds,
  review,
  rng,
  sameAnswer,
  topicResult,
  vary,
  weekly,
  type Level,
  type Minutes,
  type Mistake,
  type MistakeType,
  type PracticeWord,
  type Session,
  type Skill,
  type StepKind,
  type Topic,
  type WordSource
} from '../practice/model'
import { buildSteps, dictationScore, type Step } from '../practice/session'
import {
  buildItems,
  gradeAnswer,
  loadAppWords,
  loadBank,
  loadJournal,
  mistakeRow,
  saveItems,
  saveProfile,
  sessionRow,
  topicRow,
  wordRow,
  type GradeResult,
  type Journal
} from '../practice/store'

type Tab = 'today' | 'words' | 'journal' | 'progress'
type L = Record<Locale, string>
const T = {
  title: { en: "Today's practice", sv: 'Dagens övning', fa: 'تمرین امروز', de: 'Heutige Übung' },
  intro: {
    en: 'A short Swedish session built from your words, your mistakes and your level.',
    sv: 'Ett kort pass i svenska, byggt på dina ord, dina fel och din nivå.',
    fa: 'یک تمرین کوتاه سوئدی، ساخته از لغت‌ها، اشتباه‌ها و سطح خودت.',
    de: 'Eine kurze Schwedisch-Einheit aus deinen Wörtern, Fehlern und deinem Niveau.'
  },
  tabs: {
    today: { en: 'Today', sv: 'I dag', fa: 'امروز', de: 'Heute' },
    words: { en: 'Word list', sv: 'Ordlista', fa: 'لیست لغات', de: 'Wortliste' },
    journal: { en: 'Practice journal', sv: 'Övningsdagbok', fa: 'دفتر تمرین', de: 'Übungstagebuch' },
    progress: { en: 'Progress', sv: 'Framsteg', fa: 'پیشرفت', de: 'Fortschritt' }
  } as Record<Tab, L>,
  signin: {
    en: 'Sign in to practise: your word list and journal are kept in your account.',
    sv: 'Logga in för att öva: ordlistan och dagboken sparas på ditt konto.',
    fa: 'برای تمرین وارد شو: لیست لغات و دفتر تمرین در حساب خودت نگه داشته می‌شود.',
    de: 'Melde dich an: Wortliste und Tagebuch werden in deinem Konto gespeichert.'
  },
  login: { en: 'Log in', sv: 'Logga in', fa: 'ورود', de: 'Anmelden' },
  loading: { en: 'Loading your words and journal…', sv: 'Hämtar dina ord och din dagbok…', fa: 'در حال آوردن لغت‌ها و دفتر…', de: 'Wörter und Tagebuch werden geladen…' },
  loadError: {
    en: 'Your practice data could not be loaded. Try again in a moment.',
    sv: 'Dina övningsdata kunde inte hämtas. Försök igen om en stund.',
    fa: 'اطلاعات تمرین آورده نشد. کمی بعد دوباره امتحان کن.',
    de: 'Deine Übungsdaten konnten nicht geladen werden. Versuch es gleich noch einmal.'
  },
  retry: { en: 'Try again', sv: 'Försök igen', fa: 'دوباره', de: 'Erneut versuchen' },
  minutes: { en: 'How long today?', sv: 'Hur länge i dag?', fa: 'امروز چقدر وقت داری؟', de: 'Wie lange heute?' },
  min: { en: 'min', sv: 'min', fa: 'دقیقه', de: 'Min.' },
  level: { en: 'Your level', sv: 'Din nivå', fa: 'سطح تو', de: 'Dein Niveau' },
  focus: { en: "Today's focus", sv: 'Fokus i dag', fa: 'تمرکز امروز', de: 'Heutiger Schwerpunkt' },
  due: { en: 'due for review', sv: 'att repetera', fa: 'موعد مرور', de: 'fällig' },
  start: { en: 'Start', sv: 'Börja', fa: 'شروع', de: 'Los geht’s' },
  resume: { en: 'Continue where you stopped', sv: 'Fortsätt där du slutade', fa: 'ادامه از همان‌جا', de: 'Weitermachen' },
  restart: { en: 'Start a new session', sv: 'Börja ett nytt pass', fa: 'شروع تمرین تازه', de: 'Neue Einheit' },
  building: { en: 'Preparing today’s exercises…', sv: 'Förbereder dagens övningar…', fa: 'در حال آماده کردن تمرین‌های امروز…', de: 'Die heutigen Übungen werden vorbereitet…' },
  offlinePlan: {
    en: 'The writing coach is not available right now, so today uses word exercises only.',
    sv: 'Skrivcoachen är inte tillgänglig just nu, så i dag blir det bara ordövningar.',
    fa: 'مربی نوشتن الان در دسترس نیست، برای همین امروز فقط تمرین لغت داریم.',
    de: 'Der Schreibcoach ist gerade nicht erreichbar, heute gibt es nur Wortübungen.'
  },
  check: { en: 'Check', sv: 'Rätta', fa: 'بررسی', de: 'Prüfen' },
  next: { en: 'Next', sv: 'Nästa', fa: 'بعدی', de: 'Weiter' },
  show: { en: 'Show answer', sv: 'Visa svaret', fa: 'جواب را نشان بده', de: 'Lösung zeigen' },
  tryAgain: { en: 'Try once more', sv: 'Försök en gång till', fa: 'یک بار دیگر امتحان کن', de: 'Noch einmal versuchen' },
  right: { en: 'Right!', sv: 'Rätt!', fa: 'درست!', de: 'Richtig!' },
  notQuite: { en: 'Not quite.', sv: 'Inte riktigt.', fa: 'نه کاملاً.', de: 'Nicht ganz.' },
  answer: { en: 'Answer', sv: 'Svar', fa: 'جواب', de: 'Lösung' },
  yourAnswer: { en: 'Your answer', sv: 'Ditt svar', fa: 'جواب تو', de: 'Deine Antwort' },
  checking: { en: 'Checking…', sv: 'Rättar…', fa: 'در حال بررسی…', de: 'Wird geprüft…' },
  hintCheck: { en: 'Look again at', sv: 'Titta igen på', fa: 'دوباره نگاه کن به', de: 'Schau noch einmal auf' },
  corrected: { en: 'Corrected', sv: 'Rättat', fa: 'اصلاح‌شده', de: 'Korrigiert' },
  better: { en: 'More natural', sv: 'Mer naturligt', fa: 'طبیعی‌تر', de: 'Natürlicher' },
  gradeDown: {
    en: 'This answer could not be checked right now. Compare with the model answer:',
    sv: 'Svaret kunde inte rättas just nu. Jämför med mönstersvaret:',
    fa: 'الان امکان بررسی این جواب نبود. با جواب نمونه مقایسه کن:',
    de: 'Die Antwort konnte gerade nicht geprüft werden. Vergleiche mit der Musterlösung:'
  },
  prompts: {
    recall: { en: 'Write in Swedish:', sv: 'Skriv på svenska:', fa: 'به سوئدی بنویس:', de: 'Schreib auf Schwedisch:' },
    choice: { en: 'Which Swedish word means', sv: 'Vilket svenskt ord betyder', fa: 'کدام کلمه‌ی سوئدی یعنی', de: 'Welches schwedische Wort bedeutet' },
    cloze: { en: 'Fill the gap:', sv: 'Fyll i luckan:', fa: 'جای خالی را پر کن:', de: 'Fülle die Lücke:' },
    fix: { en: 'Complete the sentence:', sv: 'Gör klart meningen:', fa: 'جمله را کامل کن:', de: 'Ergänze den Satz:' },
    translate: { en: 'Translate into Swedish:', sv: 'Översätt till svenska:', fa: 'به سوئدی ترجمه کن:', de: 'Übersetze ins Schwedische:' },
    read: { en: 'Read and answer in Swedish:', sv: 'Läs och svara på svenska:', fa: 'بخوان و به سوئدی جواب بده:', de: 'Lies und antworte auf Schwedisch:' },
    dictation: { en: 'Listen and write what you hear:', sv: 'Lyssna och skriv det du hör:', fa: 'گوش کن و همان را بنویس:', de: 'Hör zu und schreib, was du hörst:' },
    write: { en: 'Write a short text:', sv: 'Skriv en kort text:', fa: 'یک متن کوتاه بنویس:', de: 'Schreib einen kurzen Text:' }
  } as Record<StepKind, L>,
  play: { en: 'Play', sv: 'Spela', fa: 'پخش', de: 'Abspielen' },
  slow: { en: 'Slower', sv: 'Långsammare', fa: 'آهسته‌تر', de: 'Langsamer' },
  helpers: { en: 'Useful words', sv: 'Användbara ord', fa: 'کلمه‌های کمکی', de: 'Nützliche Wörter' },
  done: { en: 'Well done, today’s practice is finished.', sv: 'Bra jobbat, dagens övning är klar.', fa: 'آفرین، تمرین امروز تمام شد.', de: 'Gut gemacht, die heutige Übung ist fertig.' },
  score: { en: 'right', sv: 'rätt', fa: 'درست', de: 'richtig' },
  newMistakes: { en: 'new points in your journal', sv: 'nya punkter i dagboken', fa: 'مورد تازه در دفتر', de: 'neue Punkte im Tagebuch' },
  improved: { en: 'Right this time', sv: 'Rätt den här gången', fa: 'این بار درست شد', de: 'Diesmal richtig' },
  streak: { en: 'days in a row', sv: 'dagar i rad', fa: 'روز پشت سر هم', de: 'Tage in Folge' },
  again: { en: 'Practise again', sv: 'Öva igen', fa: 'دوباره تمرین کن', de: 'Nochmal üben' },
  saveError: {
    en: 'Some answers were not saved. They will be saved with your next answer.',
    sv: 'Några svar sparades inte. De sparas med nästa svar.',
    fa: 'بعضی جواب‌ها ذخیره نشد؛ با جواب بعدی ذخیره می‌شوند.',
    de: 'Einige Antworten wurden nicht gespeichert; sie werden mit der nächsten gespeichert.'
  },
  noWords: {
    en: 'Your list is empty. Add words in the App or tap words while reading, and they will show up here.',
    sv: 'Listan är tom. Lägg till ord i appen eller tryck på ord när du läser, så hamnar de här.',
    fa: 'لیست خالی است. در اپ لغت اضافه کن یا موقع خواندن روی کلمه‌ها بزن تا این‌جا بیایند.',
    de: 'Die Liste ist leer. Füge in der App Wörter hinzu oder tippe beim Lesen auf Wörter.'
  },
  all: { en: 'All', sv: 'Alla', fa: 'همه', de: 'Alle' },
  sources: {
    mine: { en: 'My words', sv: 'Mina ord', fa: 'لغت‌های من', de: 'Meine Wörter' },
    tap: { en: 'Tapped while reading', sv: 'Tryckta i texter', fa: 'کلیک در متن‌ها', de: 'Beim Lesen angetippt' },
    mistake: { en: 'Hard for me', sv: 'Svåra för mig', fa: 'سخت برای من', de: 'Schwierig für mich' },
    level: { en: 'For my level', sv: 'För min nivå', fa: 'مناسب سطح من', de: 'Für mein Niveau' },
    lesson: { en: 'From lessons', sv: 'Från lektioner', fa: 'از کلاس‌ها', de: 'Aus dem Unterricht' }
  } as Record<WordSource, L>,
  status: {
    new: { en: 'New', sv: 'Ny', fa: 'تازه', de: 'Neu' },
    practising: { en: 'Practising', sv: 'Övar', fa: 'در تمرین', de: 'Wird geübt' },
    known: { en: 'Known', sv: 'Kan', fa: 'بلدم', de: 'Kann ich' }
  } as Record<'new' | 'practising' | 'known', L>,
  topicStatus: {
    todo: { en: 'Not started', sv: 'Inte påbörjad', fa: 'شروع نشده', de: 'Nicht begonnen' },
    practising: { en: 'Practising', sv: 'Övar', fa: 'در تمرین', de: 'Wird geübt' },
    mastered: { en: 'Mastered', sv: 'Behärskar', fa: 'مسلط', de: 'Sitzt' }
  } as Record<Topic['status'], L>,
  types: {
    word_order: { en: 'Word order', sv: 'Ordföljd', fa: 'جای کلمات', de: 'Wortstellung' },
    preposition: { en: 'Preposition', sv: 'Preposition', fa: 'حرف اضافه', de: 'Präposition' },
    gender: { en: 'en / ett', sv: 'en / ett', fa: 'en / ett', de: 'en / ett' },
    verb_tense: { en: 'Verb form', sv: 'Verbform', fa: 'زمان و شکل فعل', de: 'Verbform' },
    agreement: { en: 'Agreement', sv: 'Böjning', fa: 'هماهنگی صفت و اسم', de: 'Kongruenz' },
    pronoun: { en: 'Pronoun', sv: 'Pronomen', fa: 'ضمیر', de: 'Pronomen' },
    spelling: { en: 'Spelling', sv: 'Stavning', fa: 'املا', de: 'Rechtschreibung' },
    vocabulary: { en: 'Word choice', sv: 'Ordval', fa: 'انتخاب کلمه', de: 'Wortwahl' },
    other: { en: 'Other', sv: 'Annat', fa: 'سایر', de: 'Sonstiges' }
  } as Record<MistakeType, L>,
  skills: {
    vocab: { en: 'Vocabulary', sv: 'Ordförråd', fa: 'واژگان', de: 'Wortschatz' },
    grammar: { en: 'Grammar', sv: 'Grammatik', fa: 'گرامر', de: 'Grammatik' },
    writing: { en: 'Writing', sv: 'Skrivande', fa: 'نوشتن', de: 'Schreiben' },
    reading: { en: 'Reading', sv: 'Läsning', fa: 'خواندن', de: 'Lesen' },
    listening: { en: 'Listening', sv: 'Hörförståelse', fa: 'شنیدن', de: 'Hören' }
  } as Record<Skill, L>,
  word: { en: 'Word', sv: 'Ord', fa: 'کلمه', de: 'Wort' },
  meaning: { en: 'Meaning', sv: 'Betydelse', fa: 'معنی', de: 'Bedeutung' },
  nextReview: { en: 'Next review', sv: 'Nästa repetition', fa: 'مرور بعدی', de: 'Nächste Wiederholung' },
  errors: { en: 'Mistakes', sv: 'Antal fel', fa: 'تعداد خطا', de: 'Fehler' },
  mistakes: { en: 'Recurring mistakes', sv: 'Återkommande fel', fa: 'اشتباهات تکراری', de: 'Wiederkehrende Fehler' },
  noMistakes: { en: 'No mistakes recorded yet.', sv: 'Inga fel sparade ännu.', fa: 'هنوز اشتباهی ثبت نشده.', de: 'Noch keine Fehler gespeichert.' },
  type: { en: 'Type', sv: 'Typ', fa: 'نوع', de: 'Art' },
  example: { en: 'Example', sv: 'Exempel', fa: 'مثال', de: 'Beispiel' },
  times: { en: 'Times', sv: 'Gånger', fa: 'تکرار', de: 'Mal' },
  roadmap: { en: 'Roadmap to B1', sv: 'Vägen till B1', fa: 'نقشه‌ی راه تا B1', de: 'Weg zu B1' },
  sessions: { en: 'Sessions', sv: 'Pass', fa: 'دفتر جلسه‌ها', de: 'Einheiten' },
  noSessions: { en: 'No sessions yet.', sv: 'Inga pass ännu.', fa: 'هنوز جلسه‌ای ثبت نشده.', de: 'Noch keine Einheiten.' },
  week: { en: 'This week', sv: 'Den här veckan', fa: 'این هفته', de: 'Diese Woche' },
  daysPractised: { en: 'days practised', sv: 'dagar med övning', fa: 'روز تمرین', de: 'Übungstage' },
  minutesTotal: { en: 'minutes', sv: 'minuter', fa: 'دقیقه', de: 'Minuten' },
  knownWords: { en: 'words known', sv: 'ord du kan', fa: 'لغت بلدم', de: 'gelernte Wörter' },
  vsLast: { en: 'last week', sv: 'förra veckan', fa: 'هفته‌ی قبل', de: 'letzte Woche' },
  topMistakes: { en: 'Most frequent mistakes', sv: 'Vanligaste felen', fa: 'پرتکرارترین اشتباه‌ها', de: 'Häufigste Fehler' },
  mastered: { en: 'Mastered this week', sv: 'Behärskar sedan i veckan', fa: 'این هفته مسلط شدی', de: 'Diese Woche gelernt' },
  nextStep: { en: 'Next step', sv: 'Nästa steg', fa: 'قدم بعدی', de: 'Nächster Schritt' },
  none: { en: 'Nothing yet.', sv: 'Inget ännu.', fa: 'هنوز چیزی نیست.', de: 'Noch nichts.' },
  of: { en: 'of', sv: 'av', fa: 'از', de: 'von' }
}

const RUN_KEY = (userId: string, day: string) => `lingo3.practice.run.${userId}.${day}`
const THEMES = ['work', 'energy', 'travel', 'family', 'daily life', 'health', 'school', 'shopping', 'nature', 'food']
interface Run {
  minutes: Minutes
  steps: Step[]
  index: number
  offline: boolean
  results: { right: boolean; skill: Skill }[]
  newMistakes: number
  improved: string[]
}

function placementLevel(): Level {
  try {
    const raw = localStorage.getItem('lingo3.placement.sv')
    const level = raw ? (JSON.parse(raw) as { level?: string }).level : undefined
    return (LEVELS as readonly string[]).includes(level ?? '') ? (level as Level) : 'A1'
  } catch {
    return 'A1'
  }
}
function readRun(userId: string, day: string): Run | null {
  try {
    const raw = localStorage.getItem(RUN_KEY(userId, day))
    return raw ? (JSON.parse(raw) as Run) : null
  } catch {
    return null
  }
}
function writeRun(userId: string, day: string, run: Run | null) {
  try {
    if (run) localStorage.setItem(RUN_KEY(userId, day), JSON.stringify(run))
    else localStorage.removeItem(RUN_KEY(userId, day))
  } catch {
    /* storage blocked: the run is not resumable after a reload, nothing else breaks */
  }
}

export function AcademyPractice({ locale, userId, onLogin }: { locale: Locale; userId: string | null; onLogin: () => void }) {
  const l = (x: L) => x[locale]
  const [tab, setTab] = useState<Tab>('today')
  const [journal, setJournal] = useState<Journal | null>(null)
  const [words, setWords] = useState<PracticeWord[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'error' | 'ready'>('loading')
  const [level, setLevel] = useState<Level>(placementLevel)
  const [minutes, setMinutes] = useState<Minutes>(10)
  const [run, setRun] = useState<Run | null>(null)
  const [building, setBuilding] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const pending = useRef<Parameters<typeof saveItems>[1]>([])
  const today = dayKey()
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!userId) return
    let live = true
    setLoadState('loading')
    void (async () => {
      try {
        const [j, app, bank] = await Promise.all([loadJournal(userId), loadAppWords(userId).catch(() => []), loadBank()])
        if (!live) return
        const lv = j.profile?.level ?? placementLevel()
        setLevel(lv)
        if (j.profile?.minutes) setMinutes(j.profile.minutes)
        setJournal(j)
        setWords(mergeWords({ app, taps: j.taps, saved: j.words, bank, level: lv, today }))
        setRun(readRun(userId, today))
        setLoadState('ready')
      } catch {
        if (live) setLoadState('error')
      }
    })()
    return () => {
      live = false
    }
  }, [userId, reload, today])

  const topics = useMemo(
    () => (journal ? nextTopics(journal.topics, journal.mistakes, level, today, 3) : []),
    [journal, level, today]
  )
  const dueCount = useMemo(
    () =>
      words.filter(w => w.interval > 0 && w.status !== 'known' && isDue(w, today)).length +
      (journal?.mistakes.filter(m => isDue(m, today)).length ?? 0),
    [words, journal, today]
  )

  if (!userId)
    return (
      <section className="academy-section ac-practice">
        <h1>{l(T.title)}</h1>
        <p>{l(T.intro)}</p>
        <div className="academy-empty">
          <p>{l(T.signin)}</p>
          <button type="button" className="ac-btn primary" onClick={onLogin}>
            {l(T.login)}
          </button>
        </div>
      </section>
    )

  async function flush(items: Parameters<typeof saveItems>[1]) {
    pending.current.push(...items)
    const batch = pending.current
    pending.current = []
    try {
      await saveItems(userId!, batch)
      setSaveError(false)
    } catch {
      pending.current.unshift(...batch)
      setSaveError(true)
    }
  }

  async function start() {
    if (!journal) return
    setBuilding(true)
    void saveProfile(userId!, { level, minutes }).catch(() => undefined)
    const random = rng(userId + today + String(Date.now()))
    let ai: Awaited<ReturnType<typeof buildItems>> | null = null
    const counts = PLAN[minutes]
    const chosen = pickWords(words, counts.recall + counts.choice + counts.cloze + counts.dictation + 2, today, random)
    const dueMistakes = [...journal.mistakes].filter(m => isDue(m, today)).sort((a, b) => b.count - a.count)
    try {
      ai = await buildItems({
        level,
        explain: locale,
        theme: THEMES[Math.floor(random() * THEMES.length)],
        words: chosen.map(w => ({ sv: w.sv, meaning: w.meaning })),
        topics,
        mistakes: dueMistakes.slice(0, 3).map(m => ({ type: m.type, wrong: m.wrong, right: m.right, rule: m.rule })),
        counts: {
          fix: counts.fix,
          translate: counts.translate,
          read: counts.read,
          write: counts.write,
          examples: chosen.filter(w => !w.example).length
        }
      })
    } catch {
      ai = null
    }
    const kinds = vary(planKinds(minutes, Boolean(ai), chosen.length), random)
    const steps = buildSteps(kinds, chosen, words, ai, random)
    // The reading questions stay together and in order.
    const reads = steps.filter(s => s.kind === 'read')
    const ordered = reads.length ? [...steps.filter(s => s.kind !== 'read')] : steps
    if (reads.length) ordered.splice(Math.min(ordered.length, Math.ceil(ordered.length / 2)), 0, ...reads)
    const next: Run = { minutes, steps: ordered, index: 0, offline: !ai, results: [], newMistakes: 0, improved: [] }
    setRun(next)
    writeRun(userId!, today, next)
    setBuilding(false)
  }

  /** Records one finished step in the journal and moves on. */
  function record(
    step: Step,
    outcome: { right: boolean; typed: string; grade?: GradeResult | null; firstErrors?: GradeResult['errors'] }
  ) {
    if (!journal || !run) return
    const items: Parameters<typeof saveItems>[1] = []
    let mistakes = journal.mistakes
    let topicsList = journal.topics
    let newMistakes = 0
    const improved: string[] = []
    const touchTopic = (id: string, right: boolean) => {
      if (!id || !ROADMAP.some(r => r.id === id)) return
      const old = topicsList.find(t => t.id === id) ?? { id, status: 'todo' as const, goodDays: [] }
      const t = topicResult(old, right, today)
      topicsList = [t, ...topicsList.filter(x => x.id !== id)]
      items.push(topicRow(t))
    }
    const note = (m: { type: MistakeType; wrong: string; right: string; rule: string; topic?: string }) => {
      const r = addMistake(mistakes, m, today)
      mistakes = r.list
      if (r.isNew) newMistakes++
      items.push(mistakeRow(r.row))
    }
    if ('word' in step && step.word) {
      const w = step.word
      const updated: PracticeWord = {
        ...review(w, outcome.right, today),
        errors: w.errors + (outcome.right ? 0 : 1),
        seen: today,
        sources: outcome.right || w.sources.includes('mistake') ? w.sources : [...w.sources, 'mistake']
      }
      setWords(list => list.map(x => (x.key === w.key ? updated : x)))
      items.push(wordRow(updated))
      if (outcome.right && w.errors > 0) improved.push(w.sv)
      if (!outcome.right && step.kind !== 'dictation')
        note({ type: 'vocabulary', wrong: outcome.typed, right: w.sv, rule: w.meaning })
    }
    if (step.kind === 'fix') {
      touchTopic(step.topic, outcome.right)
      const filled = step.sentence.replace(/_{2,}/, step.answer)
      const due = mistakes.find(m => isDue(m, today) && (m.topic === step.topic || m.type === step.type))
      if (outcome.right && due) {
        const m = review(due, true, today)
        mistakes = mistakes.map(x => (x.id === m.id ? m : x))
        items.push(mistakeRow(m))
        improved.push(due.right)
      }
      if (!outcome.right)
        note({ type: step.type, wrong: step.sentence.replace(/_{2,}/, outcome.typed || '…'), right: filled, rule: step.rule, topic: step.topic || undefined })
    }
    if (step.kind === 'translate' || step.kind === 'write' || step.kind === 'read') {
      const errs = outcome.firstErrors ?? outcome.grade?.errors ?? []
      for (const e of errs) {
        note({ type: e.type, wrong: e.wrong, right: e.right, rule: e.why, topic: e.topic || undefined })
        touchTopic(e.topic, false)
      }
      if (step.kind === 'translate' && outcome.right && !errs.length) touchTopic(step.topic, true)
    }
    const skill = STEP_SKILL[step.kind]
    const results = [...run.results, { right: outcome.right, skill }]
    const bySkill: Session['bySkill'] = {}
    for (const r of results) {
      const s = bySkill[r.skill] ?? { correct: 0, total: 0 }
      bySkill[r.skill] = { correct: s.correct + (r.right ? 1 : 0), total: s.total + 1 }
    }
    const old = journal.sessions.find(s => s.date === today)
    const session: Session = {
      date: today,
      minutes: run.minutes,
      planned: run.steps.length,
      done: results.length,
      bySkill,
      newMistakes: run.newMistakes + newMistakes,
      newWords: old?.newWords ?? 0
    }
    items.push(sessionRow(session))
    const nextRun: Run = {
      ...run,
      index: run.index + 1,
      results,
      newMistakes: run.newMistakes + newMistakes,
      improved: [...run.improved, ...improved]
    }
    setJournal({ ...journal, mistakes, topics: topicsList, sessions: [session, ...journal.sessions.filter(s => s.date !== today)] })
    setRun(nextRun)
    writeRun(userId!, today, nextRun)
    void flush(items)
  }

  return (
    <section className="academy-section ac-practice">
      <div className="academy-section-head">
        <h1>{l(T.title)}</h1>
        <span>{l(T.intro)}</span>
      </div>
      <div className="ac-filter-chips" role="tablist">
        {(['today', 'words', 'journal', 'progress'] as Tab[]).map(id => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={'ac-chip-btn' + (tab === id ? ' on' : '')}
            onClick={() => setTab(id)}
          >
            {l(T.tabs[id])}
          </button>
        ))}
      </div>
      {saveError && <p role="alert" className="ac-muted">{l(T.saveError)}</p>}
      {loadState === 'loading' && (
        <div className="ac-card" role="status">
          <p>{l(T.loading)}</p>
          <div className="ac-practice-skeleton" aria-hidden="true" />
        </div>
      )}
      {loadState === 'error' && (
        <div className="ac-card" role="alert">
          <p>{l(T.loadError)}</p>
          <button type="button" className="ac-btn" onClick={() => setReload(n => n + 1)}>
            {l(T.retry)}
          </button>
        </div>
      )}
      {loadState === 'ready' && journal && tab === 'today' && (
        <>
          {!run || run.index >= run.steps.length ? (
            run && run.index >= run.steps.length ? (
              <Summary
                locale={locale}
                run={run}
                streak={weekly({ sessions: journal.sessions, mistakes: journal.mistakes, topics: journal.topics, words, level, today }).streak}
                onAgain={() => {
                  writeRun(userId, today, null)
                  setRun(null)
                }}
              />
            ) : (
              <div className="ac-card ac-practice-start">
                <p>
                  <strong>{l(T.focus)}:</strong>{' '}
                  {topics.length ? topics.map(id => ROADMAP.find(r => r.id === id)?.title[locale] ?? id).join(' · ') : '—'}
                  {dueCount > 0 && (
                    <span className="ac-muted">
                      {' '}
                      · {dueCount} {l(T.due)}
                    </span>
                  )}
                </p>
                {words.length === 0 && <p className="ac-muted">{l(T.noWords)}</p>}
                <p>{l(T.minutes)}</p>
                <div className="ac-filter-chips" role="group" aria-label={l(T.minutes)}>
                  {MINUTES.map(m => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={minutes === m}
                      className={'ac-chip-btn' + (minutes === m ? ' on' : '')}
                      onClick={() => setMinutes(m)}
                    >
                      {m} {l(T.min)}
                    </button>
                  ))}
                </div>
                <label className="ac-practice-level">
                  {l(T.level)}
                  <select value={level} onChange={e => setLevel(e.target.value as Level)}>
                    {LEVELS.map(x => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <div className="academy-actions">
                  <button type="button" className="ac-btn primary" disabled={building} onClick={() => void start()}>
                    {building ? l(T.building) : run ? l(T.restart) : l(T.start)}
                  </button>
                </div>
              </div>
            )
          ) : (
            <Runner
              key={run.index}
              locale={locale}
              level={level}
              run={run}
              onDone={record}
              onRestart={() => {
                writeRun(userId, today, null)
                setRun(null)
              }}
            />
          )}
        </>
      )}
      {loadState === 'ready' && journal && tab === 'words' && <WordList locale={locale} words={words} />}
      {loadState === 'ready' && journal && tab === 'journal' && <JournalView locale={locale} journal={journal} />}
      {loadState === 'ready' && journal && tab === 'progress' && (
        <Progress locale={locale} report={weekly({ sessions: journal.sessions, mistakes: journal.mistakes, topics: journal.topics, words, level, today })} />
      )}
    </section>
  )
}

function Runner({
  locale,
  level,
  run,
  onDone,
  onRestart
}: {
  locale: Locale
  level: Level
  run: Run
  onDone: (step: Step, outcome: { right: boolean; typed: string; grade?: GradeResult | null; firstErrors?: GradeResult['errors'] }) => void
  onRestart: () => void
}) {
  const l = (x: L) => x[locale]
  const step = run.steps[run.index]
  const [typed, setTyped] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [hint, setHint] = useState('')
  // right = what the journal records (a self-corrected or helped answer counts as a mistake); shown = what the learner sees now.
  const [result, setResult] = useState<{ right: boolean; shown: boolean; grade?: GradeResult | null; down?: boolean } | null>(null)
  const [firstErrors, setFirstErrors] = useState<GradeResult['errors'] | undefined>()
  const [busy, setBusy] = useState(false)
  const [helped, setHelped] = useState(false)
  const input = useRef<HTMLTextAreaElement & HTMLInputElement>(null)

  useEffect(() => {
    if (step?.kind === 'dictation') speak(step.sentence, 'sv')
    input.current?.focus()
  }, [step])

  if (!step) return null
  const free = step.kind === 'translate' || step.kind === 'write' || step.kind === 'read'
  const expected =
    step.kind === 'recall' || step.kind === 'choice'
      ? step.word.sv
      : step.kind === 'cloze' || step.kind === 'fix'
        ? step.answer
        : step.kind === 'dictation'
          ? step.sentence
          : step.kind === 'write'
            ? ''
            : step.answer

  async function check(value = typed) {
    if (!step || result || busy) return
    if (!free) {
      const right =
        step.kind === 'dictation'
          ? dictationScore(value, step.sentence) >= 0.85
          : step.kind === 'cloze'
            ? sameAnswer(value, step.answer) || sameAnswer(value, step.word.sv)
            : sameAnswer(value, expected)
      // One hint and a second try for rule mistakes (the learner corrects first); spelling and words are told at once.
      if (!right && attempt === 0 && step.kind === 'fix' && RULE_TYPES.has(step.type)) {
        setAttempt(1)
        setHint(step.hint || l(T.types[step.type]))
        return
      }
      setResult({ right: right && !helped && attempt === 0, shown: right && !helped })
      return
    }
    setBusy(true)
    try {
      const grade = await gradeAnswer({
        level,
        explain: locale,
        kind: step.kind as 'translate' | 'write' | 'read',
        prompt: step.kind === 'translate' ? step.source : step.kind === 'read' ? step.q : step.task,
        reference: step.kind === 'write' ? '' : step.answer,
        answer: value,
        text: step.kind === 'read' ? step.body : undefined
      })
      const ruleErrors = grade.errors.filter(e => RULE_TYPES.has(e.type))
      if (attempt === 0 && ruleErrors.length && step.kind !== 'read') {
        setFirstErrors(grade.errors)
        setAttempt(1)
        setHint(ruleErrors.map(e => `«${e.wrong}» (${l(T.types[e.type])})`).join(' · '))
        return
      }
      setResult({ right: grade.ok && attempt === 0, shown: grade.ok, grade })
      if (!firstErrors) setFirstErrors(grade.errors)
    } catch {
      setResult({ right: false, shown: false, down: true })
    } finally {
      setBusy(false)
    }
  }

  function finish() {
    if (!step || !result) return
    onDone(step, { right: result.right, typed, grade: result.grade, firstErrors })
  }

  return (
    <div className="ac-card ac-practice-step" aria-live="polite">
      <div className="ac-practice-progress">
        <span>
          {run.index + 1} {l(T.of)} {run.steps.length}
        </span>
        <span className="ac-muted">{l(T.skills[STEP_SKILL[step.kind]])}</span>
        <progress max={run.steps.length} value={run.index} />
      </div>
      {run.offline && run.index === 0 && <p className="ac-muted">{l(T.offlinePlan)}</p>}
      <p className="ac-practice-prompt">
        {l(T.prompts[step.kind])}{' '}
        {(step.kind === 'recall' || step.kind === 'choice') && <strong>{step.word.meaning || step.word.sv}</strong>}
        {step.kind === 'translate' && <strong>{step.source}</strong>}
        {step.kind === 'write' && <strong>{step.task}</strong>}
      </p>
      {step.kind === 'write' && (
        <p className="ac-muted">
          {step.length}
          {step.helpers.length ? ` · ${l(T.helpers)}: ` : ''}
          <span lang="sv">{step.helpers.join(', ')}</span>
        </p>
      )}
      {step.kind === 'read' && (
        <article className="ac-practice-text" lang="sv">
          <h3>{step.title}</h3>
          {step.body.split(/\n+/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <p>
            <strong>
              {step.index + 1}/{step.total}. {step.q}
            </strong>
          </p>
        </article>
      )}
      {(step.kind === 'cloze' || step.kind === 'fix') && (
        <p className="ac-practice-sentence" lang="sv">
          {step.kind === 'cloze' ? (
            <>
              {step.before}
              <span className="ac-practice-gap">____</span>
              {step.after}
            </>
          ) : (
            step.sentence.replace(/_{2,}/, '____')
          )}
          {step.kind === 'cloze' && step.word.meaning && <span className="ac-muted"> ({step.word.meaning})</span>}
        </p>
      )}
      {step.kind === 'dictation' && (
        <div className="academy-actions">
          <button type="button" className="ac-btn" onClick={() => speak(step.sentence, 'sv')}>
            ▶ {l(T.play)}
          </button>
          <button type="button" className="ac-btn" onClick={() => speak(step.sentence, 'sv', { rate: 0.7 })}>
            {l(T.slow)}
          </button>
        </div>
      )}
      {step.kind === 'choice' ? (
        <div className="ac-practice-options" role="group">
          {step.options.map(o => (
            <button
              key={o}
              type="button"
              lang="sv"
              className={
                'ac-btn' + (result && normalise(o) === normalise(step.word.sv) ? ' primary' : '')
              }
              disabled={Boolean(result)}
              onClick={() => {
                setTyped(o)
                void check(o)
              }}
            >
              {o}
            </button>
          ))}
        </div>
      ) : (
        <form
          onSubmit={e => {
            e.preventDefault()
            if (result) finish()
            else void check()
          }}
        >
          <label className="ac-practice-answer">
            <span className="ac-muted">{l(T.yourAnswer)}</span>
            {step.kind === 'write' || step.kind === 'translate' || step.kind === 'read' || step.kind === 'dictation' ? (
              <textarea
                ref={input}
                lang="sv"
                rows={step.kind === 'write' ? 6 : 2}
                value={typed}
                readOnly={Boolean(result)}
                onChange={e => setTyped(e.target.value)}
              />
            ) : (
              <input
                ref={input}
                lang="sv"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                value={typed}
                readOnly={Boolean(result)}
                onChange={e => setTyped(e.target.value)}
              />
            )}
          </label>
          {hint && !result && (
            <p className="ac-practice-hint">
              {l(T.hintCheck)} {hint}
            </p>
          )}
          {!result && (
            <div className="academy-actions">
              <button type="submit" className="ac-btn primary" disabled={busy || !typed.trim()}>
                {busy ? l(T.checking) : attempt ? l(T.tryAgain) : l(T.check)}
              </button>
              {!free && (
                <button
                  type="button"
                  className="ac-btn"
                  onClick={() => {
                    setHelped(true)
                    setResult({ right: false, shown: false })
                  }}
                >
                  {l(T.show)}
                </button>
              )}
            </div>
          )}
        </form>
      )}
      {result && (
        <div className={'ac-practice-feedback' + (result.shown ? ' is-right' : '')} role="status">
          <p>
            <strong>{result.shown ? '✓ ' + l(T.right) : '✗ ' + l(T.notQuite)}</strong>
          </p>
          {result.down && <p className="ac-muted">{l(T.gradeDown)}</p>}
          {!free && (!result.shown || step.kind === 'dictation' || attempt > 0) && (
            <p lang="sv">
              {l(T.answer)}: <strong>{step.kind === 'fix' ? step.sentence.replace(/_{2,}/, step.answer) : expected}</strong>
            </p>
          )}
          {step.kind === 'fix' && step.rule && <p className="ac-muted">{step.rule}</p>}
          {free && result.down && step.kind !== 'write' && (
            <p lang="sv">
              <strong>{step.answer}</strong>
            </p>
          )}
          {result.grade && (
            <>
              {result.grade.corrected && result.grade.corrected !== typed.trim() && (
                <p lang="sv">
                  {l(T.corrected)}: <strong>{result.grade.corrected}</strong>
                </p>
              )}
              {(firstErrors ?? result.grade.errors).length > 0 && (
                <ul>
                  {(firstErrors ?? result.grade.errors).map((e, i) => (
                    <li key={i}>
                      <span className="ac-chip">{l(T.types[e.type])}</span> <span lang="sv">{e.wrong} → {e.right}</span>
                      {e.why ? ` — ${e.why}` : ''}
                    </li>
                  ))}
                </ul>
              )}
              {result.grade.better && result.grade.better !== result.grade.corrected && (
                <p lang="sv">
                  {l(T.better)}: {result.grade.better}
                </p>
              )}
              {result.grade.note && <p className="ac-muted">{result.grade.note}</p>}
            </>
          )}
          <div className="academy-actions">
            <button type="button" className="ac-btn primary" autoFocus onClick={finish}>
              {l(T.next)}
            </button>
          </div>
        </div>
      )}
      <p>
        <button type="button" className="academy-text-link" onClick={onRestart}>
          {l(T.restart)}
        </button>
      </p>
    </div>
  )
}

function Summary({ locale, run, streak, onAgain }: { locale: Locale; run: Run; streak: number; onAgain: () => void }) {
  const l = (x: L) => x[locale]
  const right = run.results.filter(r => r.right).length
  const by = new Map<Skill, { c: number; t: number }>()
  for (const r of run.results) {
    const s = by.get(r.skill) ?? { c: 0, t: 0 }
    by.set(r.skill, { c: s.c + (r.right ? 1 : 0), t: s.t + 1 })
  }
  return (
    <div className="ac-card ac-practice-summary" role="status">
      <h2>{l(T.done)}</h2>
      <p className="ac-level-big">
        {right} / {run.results.length}
      </p>
      <p className="ac-muted">{l(T.score)}</p>
      <ul>
        {[...by.entries()].map(([skill, s]) => (
          <li key={skill}>
            {l(T.skills[skill])}: {s.c} / {s.t}
          </li>
        ))}
      </ul>
      {run.improved.length > 0 && (
        <p>
          {l(T.improved)}: <span lang="sv">{[...new Set(run.improved)].slice(0, 5).join(', ')}</span>
        </p>
      )}
      {run.newMistakes > 0 && (
        <p className="ac-muted">
          {run.newMistakes} {l(T.newMistakes)}
        </p>
      )}
      {streak > 1 && (
        <p>
          {streak} {l(T.streak)}
        </p>
      )}
      <button type="button" className="ac-btn" onClick={onAgain}>
        {l(T.again)}
      </button>
    </div>
  )
}

function WordList({ locale, words }: { locale: Locale; words: PracticeWord[] }) {
  const l = (x: L) => x[locale]
  const [source, setSource] = useState<WordSource | 'all'>('all')
  const [query, setQuery] = useState('')
  const shown = words
    .filter(w => source === 'all' || w.sources.includes(source))
    .filter(w => !query.trim() || normalise(w.sv + ' ' + w.meaning).includes(normalise(query)))
    .sort((a, b) => b.errors - a.errors || a.next.localeCompare(b.next) || a.sv.localeCompare(b.sv, 'sv'))
    .slice(0, 300)
  if (!words.length) return <div className="academy-empty">{l(T.noWords)}</div>
  return (
    <div className="ac-card">
      <div className="ac-filter-chips" role="group">
        {(['all', 'mine', 'tap', 'mistake', 'level', 'lesson'] as const).map(s => (
          <button
            key={s}
            type="button"
            aria-pressed={source === s}
            className={'ac-chip-btn' + (source === s ? ' on' : '')}
            onClick={() => setSource(s)}
          >
            {s === 'all' ? l(T.all) : l(T.sources[s])} ({s === 'all' ? words.length : words.filter(w => w.sources.includes(s)).length})
          </button>
        ))}
      </div>
      <label className="ac-practice-answer">
        <span className="ac-muted">{l(T.word)}</span>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <div className="ac-practice-table" role="table">
        <div role="row" className="ac-practice-row is-head">
          <span role="columnheader">{l(T.word)}</span>
          <span role="columnheader">{l(T.meaning)}</span>
          <span role="columnheader">{l(T.status.practising)}</span>
          <span role="columnheader">{l(T.nextReview)}</span>
          <span role="columnheader">{l(T.errors)}</span>
        </div>
        {shown.map(w => (
          <div role="row" className="ac-practice-row" key={w.key}>
            <span role="cell" lang="sv">
              <strong>{w.sv}</strong>
            </span>
            <span role="cell">{w.meaning}</span>
            <span role="cell">{l(T.status[w.status])}</span>
            <span role="cell">{w.interval > 0 ? `${w.next} (${w.interval})` : '—'}</span>
            <span role="cell">{w.errors || w.lapses ? w.errors + w.lapses : ''}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function JournalView({ locale, journal }: { locale: Locale; journal: Journal }) {
  const l = (x: L) => x[locale]
  const status = new Map(journal.topics.map(t => [t.id, t.status]))
  const mistakes = [...journal.mistakes].sort((a, b) => a.next.localeCompare(b.next) || b.count - a.count)
  return (
    <>
      <div className="ac-card">
        <h2>{l(T.mistakes)}</h2>
        {!mistakes.length ? (
          <p className="ac-muted">{l(T.noMistakes)}</p>
        ) : (
          <div className="ac-practice-table" role="table">
            <div role="row" className="ac-practice-row is-head">
              <span role="columnheader">{l(T.type)}</span>
              <span role="columnheader">{l(T.example)}</span>
              <span role="columnheader">{l(T.times)}</span>
              <span role="columnheader">{l(T.nextReview)}</span>
            </div>
            {mistakes.map((m: Mistake) => (
              <div role="row" className="ac-practice-row" key={m.id}>
                <span role="cell">{l(T.types[m.type] ?? T.types.other)}</span>
                <span role="cell">
                  <span lang="sv">
                    {m.wrong ? <s>{m.wrong}</s> : null} {m.wrong ? '→ ' : ''}
                    <strong>{m.right}</strong>
                  </span>
                  {m.rule && <span className="ac-muted"> — {m.rule}</span>}
                </span>
                <span role="cell">{m.count}</span>
                <span role="cell">
                  {m.status === 'known' ? l(T.topicStatus.mastered) : `${m.next} (${m.interval})`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="ac-card">
        <h2>{l(T.roadmap)}</h2>
        <ol className="ac-practice-roadmap">
          {ROADMAP.map(r => (
            <li key={r.id}>
              <span className="ac-chip">{r.level}</span> {r.title[locale]} —{' '}
              <span className={status.get(r.id) === 'mastered' ? '' : 'ac-muted'}>{l(T.topicStatus[status.get(r.id) ?? 'todo'])}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="ac-card">
        <h2>{l(T.sessions)}</h2>
        {!journal.sessions.length ? (
          <p className="ac-muted">{l(T.noSessions)}</p>
        ) : (
          <ul>
            {journal.sessions.slice(0, 30).map(s => {
              const c = Object.values(s.bySkill).reduce((n, x) => n + (x?.correct ?? 0), 0)
              const t = Object.values(s.bySkill).reduce((n, x) => n + (x?.total ?? 0), 0)
              return (
                <li key={s.date}>
                  {s.date} · {s.minutes} {l(T.min)} · {s.done}/{s.planned} · {t ? Math.round((100 * c) / t) : 0}%{' '}
                  {l(T.score)}
                  {s.newMistakes ? ` · ${s.newMistakes} ${l(T.newMistakes)}` : ''}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </>
  )
}

function Progress({ locale, report }: { locale: Locale; report: ReturnType<typeof weekly> }) {
  const l = (x: L) => x[locale]
  const pct = (v: number | null) => (v == null ? '—' : Math.round(v * 100) + '%')
  return (
    <div className="ac-card">
      <h2>{l(T.week)}</h2>
      <p>
        {report.days} {l(T.daysPractised)} · {report.minutes} {l(T.minutesTotal)} · {report.known} {l(T.knownWords)}
        {report.streak > 1 ? ` · ${report.streak} ${l(T.streak)}` : ''}
      </p>
      <ul>
        {report.skills.map(s => (
          <li key={s.skill}>
            {l(T.skills[s.skill])}: {pct(s.now)} <span className="ac-muted">({l(T.vsLast)}: {pct(s.before)})</span>
          </li>
        ))}
      </ul>
      <h3>{l(T.topMistakes)}</h3>
      {report.top.length ? (
        <ul>
          {report.top.map(m => (
            <li key={m.id}>
              {l(T.types[m.type] ?? T.types.other)}: <span lang="sv">{m.right}</span> ×{m.count}
            </li>
          ))}
        </ul>
      ) : (
        <p className="ac-muted">{l(T.none)}</p>
      )}
      <h3>{l(T.mastered)}</h3>
      <p>
        {report.mastered.length
          ? report.mastered.map(id => ROADMAP.find(r => r.id === id)?.title[locale] ?? id).join(', ')
          : l(T.none)}
      </p>
      <h3>{l(T.nextStep)}</h3>
      <p>{report.next ? ROADMAP.find(r => r.id === report.next)?.title[locale] : l(T.none)}</p>
    </div>
  )
}

