import { useEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from './types'
import { speak } from '../lib/speak'
import {
  ASSESS_LEVELS,
  LEVELS,
  MODES,
  PLAN,
  RULE_TYPES,
  ROADMAP,
  STEP_SKILL,
  addMistake,
  addNote,
  dayKey,
  daysAway,
  isDue,
  journalSummary,
  levelFromAssess,
  lightStart,
  mergeWords,
  modeKinds,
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
  weeklyTrend,
  type Level,
  type Minutes,
  type Mistake,
  type MistakeType,
  type Mode,
  type Profile,
  type PracticeWord,
  type Session,
  type Skill,
  type StepKind,
  type Topic,
  type WordSource
} from '../practice/model'
import { buildSteps, dictationScore, followUpOf, vocabSteps, type Step } from '../practice/session'
import {
  buildItems,
  gradeAnswer,
  loadAppWords,
  loadBank,
  loadJournal,
  mistakeRow,
  noteRow,
  saveItems,
  saveProfile,
  sessionRow,
  topicRow,
  wordRow,
  analysisRow,
  analyzeJournal,
  loadAiPlan,
  loadLatestAnalysis,
  type GradeResult,
  type Journal,
  type SavedAnalysis
} from '../practice/store'
import { enabledMinutes, enabledThemes, useSiteSettings } from './siteSettings'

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
    write: { en: 'Write a short text:', sv: 'Skriv en kort text:', fa: 'یک متن کوتاه بنویس:', de: 'Schreib einen kurzen Text:' },
    lesson: { en: 'Grammar point:', sv: 'Grammatik:', fa: 'نکته‌ی گرامر:', de: 'Grammatikpunkt:' },
    compose: { en: 'Write your own Swedish sentence with', sv: 'Skriv en egen mening med', fa: 'یک جمله‌ی سوئدی از خودت بساز با', de: 'Schreib einen eigenen schwedischen Satz mit' }
  } as Record<StepKind, L>,
  modes: {
    today: { en: "Today's practice", sv: 'Dagens övning', fa: 'تمرین امروز', de: 'Heutige Übung' },
    sentence: { en: 'Sentence practice', sv: 'Meningsövning', fa: 'تمرین جمله', de: 'Satzübung' },
    writing: { en: 'Writing practice', sv: 'Skrivövning', fa: 'تمرین نوشتن', de: 'Schreibübung' },
    reading: { en: 'Reading', sv: 'Läsförståelse', fa: 'درک متن', de: 'Leseverstehen' },
    grammar: { en: 'Grammar', sv: 'Grammatik', fa: 'گرامر سوئدی', de: 'Grammatik' },
    vocabulary: { en: 'Vocabulary', sv: 'Ordförråd', fa: 'واژگان سوئدی', de: 'Wortschatz' },
    review: { en: 'Review', sv: 'Repetition', fa: 'مرور سوئدی', de: 'Wiederholung' },
    assess: { en: 'Level check (5 sentences)', sv: 'Nivåtest (5 meningar)', fa: 'سنجش سطح (۵ جمله)', de: 'Niveautest (5 Sätze)' }
  } as Record<Mode, L>,
  modeInfo: {
    today: { en: 'A mixed test of all skills.', sv: 'Ett blandat test av alla färdigheter.', fa: 'تست ترکیبی همه‌ی مهارت‌ها.', de: 'Ein gemischter Test aller Fertigkeiten.' },
    sentence: { en: 'Five sentences to translate, with corrections.', sv: 'Fem meningar att översätta, med rättning.', fa: 'پنج جمله برای ترجمه، با تصحیح.', de: 'Fünf Sätze zum Übersetzen, mit Korrektur.' },
    writing: { en: 'One short text on a topic, corrected.', sv: 'En kort text om ett ämne, rättad.', fa: 'یک متن کوتاه درباره‌ی یک موضوع، با تصحیح.', de: 'Ein kurzer Text zu einem Thema, korrigiert.' },
    reading: { en: 'A new text and questions in Swedish.', sv: 'En ny text och frågor på svenska.', fa: 'یک متن تازه و سؤال‌های سوئدی.', de: 'Ein neuer Text und Fragen auf Schwedisch.' },
    grammar: { en: 'A three-line lesson and five exercises.', sv: 'En kort genomgång och fem övningar.', fa: 'توضیح سه‌خطی و پنج تمرین.', de: 'Eine kurze Erklärung und fünf Übungen.' },
    vocabulary: { en: 'Up to five words: meaning, gap, own sentence.', sv: 'Upp till fem ord: betydelse, lucka, egen mening.', fa: 'تا پنج واژه: معنی، جای خالی، جمله‌ی خودت.', de: 'Bis zu fünf Wörter: Bedeutung, Lücke, eigener Satz.' },
    review: { en: 'Words and mistakes that are due.', sv: 'Ord och fel som ska repeteras.', fa: 'لغت‌ها و اشتباه‌هایی که موعد مرورشان است.', de: 'Fällige Wörter und Fehler.' },
    assess: { en: 'Five sentences from easy to hard set your level.', sv: 'Fem meningar från lätt till svår ger din nivå.', fa: 'پنج جمله از آسان به سخت، سطحت را تعیین می‌کند.', de: 'Fünf Sätze von leicht bis schwer bestimmen dein Niveau.' }
  } as Record<Mode, L>,
  chooseMode: { en: 'What would you like to practise?', sv: 'Vad vill du öva?', fa: 'چه چیزی تمرین کنیم؟', de: 'Was möchtest du üben?' },
  goal: { en: "Today's goal", sv: 'Dagens mål', fa: 'هدف امروز', de: 'Heutiges Ziel' },
  goalReview: { en: 'review', sv: 'repetera', fa: 'مرور', de: 'Wiederholung' },
  welcomeBack: {
    en: 'Welcome back! We start with a light review.',
    sv: 'Välkommen tillbaka! Vi börjar med en lätt repetition.',
    fa: 'خوش برگشتی! با یک مرور سبک شروع می‌کنیم.',
    de: 'Willkommen zurück! Wir beginnen mit einer leichten Wiederholung.'
  },
  theme: { en: 'Topic', sv: 'Ämne', fa: 'موضوع', de: 'Thema' },
  themes: {
    surprise: { en: 'Surprise me', sv: 'Överraska mig', fa: 'هر چه شد', de: 'Überrasch mich' },
    work: { en: 'Work', sv: 'Arbete', fa: 'کار', de: 'Arbeit' },
    energy: { en: 'Energy', sv: 'Energi', fa: 'انرژی', de: 'Energie' },
    'wind power': { en: 'Wind power', sv: 'Vindkraft', fa: 'توربین بادی', de: 'Windkraft' },
    travel: { en: 'Travel', sv: 'Resor', fa: 'سفر', de: 'Reisen' },
    family: { en: 'Family', sv: 'Familj', fa: 'خانواده', de: 'Familie' },
    'daily life': { en: 'Daily life', sv: 'Vardag', fa: 'زندگی روزمره', de: 'Alltag' },
    health: { en: 'Health', sv: 'Hälsa', fa: 'سلامت', de: 'Gesundheit' },
    school: { en: 'School', sv: 'Skola', fa: 'مدرسه', de: 'Schule' },
    shopping: { en: 'Shopping', sv: 'Handla', fa: 'خرید', de: 'Einkaufen' }
  } as Record<string, L>,
  assessFirst: {
    en: 'Your level has not been measured yet. A five-sentence check takes two minutes.',
    sv: 'Din nivå är inte mätt ännu. Ett test med fem meningar tar två minuter.',
    fa: 'سطحت هنوز سنجیده نشده. سنجش با پنج جمله دو دقیقه طول می‌کشد.',
    de: 'Dein Niveau ist noch nicht gemessen. Ein Test mit fünf Sätzen dauert zwei Minuten.'
  },
  assessResult: { en: 'Your level is set to', sv: 'Din nivå är nu', fa: 'سطحت تعیین شد:', de: 'Dein Niveau ist jetzt' },
  assessOffline: {
    en: 'The level check needs the writing coach, which is not available right now.',
    sv: 'Nivåtestet behöver skrivcoachen, som inte är tillgänglig just nu.',
    fa: 'سنجش سطح به مربی نوشتن نیاز دارد که الان در دسترس نیست.',
    de: 'Der Niveautest braucht den Schreibcoach, der gerade nicht erreichbar ist.'
  },
  followUp: { en: 'One more with the same rule', sv: 'En till med samma regel', fa: 'یکی دیگر با همان قاعده', de: 'Noch einer mit derselben Regel' },
  understood: { en: 'Got it, on to the exercises', sv: 'Jag förstår, till övningarna', fa: 'فهمیدم، برویم سراغ تمرین', de: 'Verstanden, zu den Übungen' },
  notes: { en: 'Teaching notes', sv: 'Lärpunkter', fa: 'نکته‌های آموزشی', de: 'Lernpunkte' },
  noNotes: { en: 'No notes yet.', sv: 'Inga lärpunkter ännu.', fa: 'هنوز نکته‌ای ثبت نشده.', de: 'Noch keine Lernpunkte.' },
  tip: { en: 'Note', sv: 'Lärpunkt', fa: 'نکته', de: 'Lernpunkt' },
  forms: { en: 'Forms', sv: 'Former', fa: 'شکل‌ها', de: 'Formen' },
  nothingDue: {
    en: 'Nothing is due today, so here are a few words to keep them fresh.',
    sv: 'Inget ska repeteras i dag, så här är några ord att hålla fräscha.',
    fa: 'امروز چیزی موعد مرور ندارد؛ چند لغت برای تازه ماندن.',
    de: 'Heute ist nichts fällig, hier ein paar Wörter zum Auffrischen.'
  },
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
  of: { en: 'of', sv: 'av', fa: 'از', de: 'von' },
  trend: { en: 'Progress over the last weeks', sv: 'Utveckling de senaste veckorna', fa: 'روند پیشرفت در هفته‌های اخیر', de: 'Fortschritt der letzten Wochen' },
  weekOf: { en: 'Week from', sv: 'Veckan från', fa: 'هفته‌ی از', de: 'Woche ab' },
  rightShare: { en: 'right answers', sv: 'rätta svar', fa: 'جواب درست', de: 'richtige Antworten' },
  reportTitle: { en: 'Swedish practice report', sv: 'Rapport: svenskövning', fa: 'گزارش تمرین سوئدی', de: 'Bericht: Schwedischübung' },
  openJournal: { en: 'Open practice and journal', sv: 'Öppna övning och dagbok', fa: 'باز کردن تمرین و دفتر', de: 'Übung und Tagebuch öffnen' },
  reportEmpty: {
    en: 'No practice yet. Your report and progress appear here after your first session.',
    sv: 'Ingen övning ännu. Rapporten och utvecklingen visas här efter ditt första pass.',
    fa: 'هنوز تمرینی نکرده‌ای. گزارش و روند پیشرفت بعد از اولین تمرین این‌جا می‌آید.',
    de: 'Noch keine Übung. Bericht und Fortschritt erscheinen hier nach der ersten Einheit.'
  },
  latestNotes: { en: 'Latest teaching notes', sv: 'Senaste lärpunkter', fa: 'آخرین نکته‌های آموزشی', de: 'Neueste Lernpunkte' }
}

const RUN_KEY = (userId: string, day: string) => `lingo3.practice.run.${userId}.${day}`
const THEMES = ['work', 'energy', 'wind power', 'travel', 'family', 'daily life', 'health', 'school', 'shopping']
interface Run {
  /** Missing in runs saved before modes existed: treated as 'today'. */
  mode?: Mode
  goal?: string
  /** Level check: each sentence's level and whether it was right; the level set at the end. */
  assess?: { level: Level; right: boolean }[]
  resultLevel?: Level
  /** Today's journal row as it was when this run started (earlier runs the same day). */
  base?: Session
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
  const [theme, setTheme] = useState('surprise')
  const [levelFrom, setLevelFrom] = useState<Profile['levelFrom']>()
  const [assessDown, setAssessDown] = useState(false)
  const [hasPlacement] = useState(() => {
    try {
      return Boolean(localStorage.getItem('lingo3.placement.sv'))
    } catch {
      return false
    }
  })
  const pending = useRef<Parameters<typeof saveItems>[1]>([])
  const settings = useSiteSettings()
  const themes = enabledThemes(settings)
  const minuteChoices = enabledMinutes(settings)
  useEffect(() => {
    if (minuteChoices.length && !minuteChoices.includes(minutes)) setMinutes(minuteChoices[0])
  }, [minuteChoices.join(','), minutes])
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
        setLevelFrom(j.profile?.levelFrom)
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
  const away = useMemo(() => (journal ? daysAway(journal.sessions, today) : 0), [journal, today])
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

  async function start(mode: Mode) {
    if (!journal) return
    setBuilding(true)
    void saveProfile(userId!, { level, minutes, levelFrom: levelFrom ?? (hasPlacement ? 'placement' : undefined) }).catch(() => undefined)
    const random = rng(userId + today + mode + String(Date.now()))
    const pool = themes.length ? themes : THEMES
    const chosenTheme = theme === 'surprise' || !pool.includes(theme) ? pool[Math.floor(random() * pool.length)] : theme
    const dueMistakes = [...journal.mistakes].filter(m => isDue(m, today)).sort((a, b) => b.count - a.count)
    const dueWords = words.filter(w => w.interval > 0 && isDue(w, today))
    const lessonTopic = topics[0] ?? ROADMAP[0].id
    const counts = PLAN[minutes]
    const wordCount =
      mode === 'today'
        ? counts.recall + counts.choice + counts.cloze + counts.dictation + 2
        : mode === 'vocabulary'
          ? 5
          : mode === 'review'
            ? 8
            : 5
    const chosen = mode === 'review' && dueWords.length
      ? pickWords(dueWords, wordCount, today, random)
      : pickWords(words, wordCount, today, random)
    const needs = mode === 'today'
      ? { fix: counts.fix, translate: counts.translate, read: counts.read, write: counts.write }
      : {
          fix: mode === 'grammar' ? 5 : mode === 'review' ? Math.min(4, dueMistakes.length) : 0,
          translate: mode === 'sentence' ? 5 : 0,
          read: mode === 'reading' ? 4 : 0,
          write: mode === 'writing' ? 1 : 0
        }
    const examples = mode === 'today' || mode === 'vocabulary' ? chosen.filter(w => !w.example).length : 0
    let ai: Awaited<ReturnType<typeof buildItems>> | null = null
    const wantsAi = needs.fix + needs.translate + needs.read + needs.write + examples > 0 || mode === 'assess' || mode === 'vocabulary'
    if (wantsAi) {
      try {
        ai = await buildItems({
          level,
          explain: locale,
          theme: chosenTheme,
          words: chosen.map(w => ({ sv: w.sv, meaning: w.meaning })),
          topics: mode === 'grammar' ? [lessonTopic] : topics,
          mistakes: dueMistakes.slice(0, mode === 'review' ? 4 : 3).map(m => ({ type: m.type, wrong: m.wrong, right: m.right, rule: m.rule })),
          counts: {
            ...needs,
            examples: Math.max(examples, mode === 'vocabulary' ? 1 : 0),
            lesson: mode === 'grammar' ? 1 : 0,
            assess: mode === 'assess' ? 5 : 0
          },
          lessonTopic: mode === 'grammar' ? lessonTopic : undefined
        })
      } catch {
        ai = null
      }
    }
    let steps: Step[]
    if (mode === 'vocabulary') steps = vocabSteps(chosen, ai)
    else if (mode === 'assess') {
      steps = (ai?.translate ?? []).slice(0, 5).map((t, i) => ({ kind: 'translate' as const, ...t, again: null, level: (t.level || ASSESS_LEVELS[i]) as Level }))
    } else {
      const away = daysAway(journal.sessions, today)
      let kinds =
        mode === 'today'
          ? vary(planKinds(minutes, Boolean(ai), chosen.length), random)
          : modeKinds(mode, Boolean(ai), { words: chosen.length, dueWords: dueWords.length, dueMistakes: dueMistakes.length })
      if (mode === 'today' && away >= 3 && away !== Infinity) kinds = lightStart(kinds)
      steps = buildSteps(kinds, chosen, words, ai, random)
      if (mode === 'today') {
        // The reading questions stay together and in order.
        const reads = steps.filter(x => x.kind === 'read')
        if (reads.length) {
          const rest: Step[] = steps.filter(x => x.kind !== 'read')
          rest.splice(Math.min(rest.length, Math.ceil(rest.length / 2)), 0, ...reads)
          steps = rest
        }
      }
    }
    if (mode === 'assess' && !steps.length) {
      setBuilding(false)
      setAssessDown(true)
      return
    }
    setAssessDown(false)
    const topicName = (id: string) => ROADMAP.find(r => r.id === id)?.title[locale] ?? id
    const goal =
      mode === 'grammar'
        ? topicName(ai?.lesson?.topic || lessonTopic)
        : mode === 'vocabulary'
          ? chosen.slice(0, 5).map(w => w.sv).join(', ')
          : (mode === 'review' || mode === 'today') && dueMistakes.length
            ? `${l(T.goalReview)}: ${l(T.types[dueMistakes[0].type])}${topics[0] ? ' · ' + topicName(topics[0]) : ''}`
            : topics[0]
              ? topicName(topics[0])
              : l(T.modes[mode])
    const next: Run = {
      mode,
      goal,
      base: journal.sessions.find(x => x.date === today),
      minutes: mode === 'today' ? minutes : 10,
      steps,
      index: 0,
      offline: wantsAi && !ai,
      results: [],
      newMistakes: 0,
      improved: [],
      ...(mode === 'assess' ? { assess: [] } : {})
    }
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
    let notes = journal.notes
    const keep = (text: string, topic?: string) => {
      if (!text.trim()) return
      const r = addNote(notes, text, today, topic)
      notes = r.list
      if (r.row) items.push(noteRow(r.row))
    }
    if (step.kind === 'lesson') {
      // A lesson is read, not answered: it becomes a teaching note and the run moves on.
      keep(`${step.title}: ${step.explain}${step.examples.length ? ' (' + step.examples.join(' / ') + ')' : ''}`, step.topic || undefined)
      const nextRun: Run = { ...run, index: run.index + 1 }
      setJournal({ ...journal, notes })
      setRun(nextRun)
      writeRun(userId!, today, nextRun)
      void flush(items)
      return
    }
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
      if (!outcome.right && step.kind !== 'dictation' && step.kind !== 'compose')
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
    if (step.kind === 'translate' || step.kind === 'write' || step.kind === 'read' || step.kind === 'compose') {
      const errs = outcome.firstErrors ?? outcome.grade?.errors ?? []
      for (const e of errs) {
        note({ type: e.type, wrong: e.wrong, right: e.right, rule: e.why, topic: e.topic || undefined })
        touchTopic(e.topic, false)
      }
      if (step.kind === 'translate' && outcome.right && !errs.length) touchTopic(step.topic, true)
    }
    if (outcome.grade?.tip) keep(outcome.grade.tip)
    // A wrong rule answer gets one more sentence on the same rule, straight away.
    const ruleMiss =
      !outcome.right &&
      (step.kind === 'fix'
        ? RULE_TYPES.has(step.type)
        : step.kind === 'translate' && (outcome.firstErrors ?? outcome.grade?.errors ?? []).some(e => RULE_TYPES.has(e.type)))
    const extra = ruleMiss ? followUpOf(step) : null
    const steps = extra ? [...run.steps.slice(0, run.index + 1), extra, ...run.steps.slice(run.index + 1)] : run.steps
    // Level check: the level is set when the last sentence is answered.
    const assess = run.assess && step.kind === 'translate' && step.level ? [...run.assess, { level: step.level, right: outcome.right }] : run.assess
    let resultLevel = run.resultLevel
    if (assess && run.index + 1 >= steps.length) {
      resultLevel = levelFromAssess(assess)
      setLevel(resultLevel)
      setLevelFrom('assess')
      void saveProfile(userId!, { level: resultLevel, minutes, levelFrom: 'assess' }).catch(() => undefined)
      setJournal(j => (j ? { ...j, profile: { level: resultLevel!, minutes, levelFrom: 'assess' } } : j))
    }
    const skill = STEP_SKILL[step.kind]
    const results = [...run.results, { right: outcome.right, skill }]
    // Several sessions on one day fill the same journal row: the row as it was when this run started, plus this run.
    const base = run.base
    const bySkill: Session['bySkill'] = { ...(base?.bySkill ?? {}) }
    for (const r of results) {
      const s = bySkill[r.skill] ?? { correct: 0, total: 0 }
      bySkill[r.skill] = { correct: s.correct + (r.right ? 1 : 0), total: s.total + 1 }
    }
    const session: Session = {
      date: today,
      minutes: (base?.minutes ?? 0) + run.minutes,
      planned: (base?.planned ?? 0) + steps.length,
      done: (base?.done ?? 0) + results.length,
      bySkill,
      newMistakes: (base?.newMistakes ?? 0) + run.newMistakes + newMistakes,
      newWords: base?.newWords ?? 0
    }
    items.push(sessionRow(session))
    const nextRun: Run = {
      ...run,
      steps,
      assess,
      resultLevel,
      index: run.index + 1,
      results,
      newMistakes: run.newMistakes + newMistakes,
      improved: [...run.improved, ...improved]
    }
    setJournal(j => ({
      ...(j ?? journal),
      notes,
      mistakes,
      topics: topicsList,
      sessions: [session, ...journal.sessions.filter(s => s.date !== today)]
    }))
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
                  <strong>{l(T.goal)}:</strong>{' '}
                  {topics.length ? topics.map(id => ROADMAP.find(r => r.id === id)?.title[locale] ?? id).join(' · ') : '—'}
                  {dueCount > 0 && (
                    <span className="ac-muted">
                      {' '}
                      · {dueCount} {l(T.due)}
                    </span>
                  )}
                </p>
                {away >= 3 && away !== Infinity && <p className="ac-practice-hint">{l(T.welcomeBack)}</p>}
                {words.length === 0 && <p className="ac-muted">{l(T.noWords)}</p>}
                {!levelFrom && !hasPlacement && (
                  <div className="ac-practice-hint">
                    <p>{l(T.assessFirst)}</p>
                    <button type="button" className="ac-btn" disabled={building} onClick={() => void start('assess')}>
                      {l(T.modes.assess)}
                    </button>
                  </div>
                )}
                {assessDown && <p role="alert" className="ac-muted">{l(T.assessOffline)}</p>}
                <label className="ac-practice-level">
                  {l(T.level)}
                  <select
                    value={level}
                    onChange={e => {
                      setLevel(e.target.value as Level)
                      setLevelFrom('manual')
                    }}
                  >
                    {LEVELS.map(x => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <p>{l(T.theme)}</p>
                <div className="ac-filter-chips" role="group" aria-label={l(T.theme)}>
                  {['surprise', ...themes].map(id => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={theme === id}
                      className={'ac-chip-btn' + (theme === id ? ' on' : '')}
                      onClick={() => setTheme(id)}
                    >
                      {l(T.themes[id])}
                    </button>
                  ))}
                </div>
                <p>{l(T.minutes)}</p>
                <div className="ac-filter-chips" role="group" aria-label={l(T.minutes)}>
                  {minuteChoices.map(m => (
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
                <div className="academy-actions">
                  <button type="button" className="ac-btn primary" disabled={building} onClick={() => void start('today')}>
                    {building ? l(T.building) : `${l(T.start)}: ${l(T.modes.today)} (${minutes} ${l(T.min)})`}
                  </button>
                </div>
                <p>
                  <strong>{l(T.chooseMode)}</strong>
                </p>
                <div className="ac-practice-modes" role="group" aria-label={l(T.chooseMode)}>
                  {MODES.filter(m => m !== 'today' && settings.practice.modes[m]).map(m => (
                    <button key={m} type="button" className="ac-btn" disabled={building} onClick={() => void start(m)}>
                      <strong>{l(T.modes[m])}</strong>
                      <span className="ac-muted">{l(T.modeInfo[m])}</span>
                    </button>
                  ))}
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
        <>
          <Progress locale={locale} report={weekly({ sessions: journal.sessions, mistakes: journal.mistakes, topics: journal.topics, words, level, today })} />
          <Trend locale={locale} sessions={journal.sessions} today={today} />
          {settings.ai.analysis && (
            <AiAnalysis
              locale={locale}
              userId={userId!}
              summary={() => journalSummary({ sessions: journal.sessions, mistakes: journal.mistakes, topics: journal.topics, words, level })}
              level={level}
            />
          )}
        </>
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
  const free = step.kind === 'translate' || step.kind === 'write' || step.kind === 'read' || step.kind === 'compose'
  const expected =
    step.kind === 'recall' || step.kind === 'choice' || step.kind === 'compose'
      ? step.word.sv
      : step.kind === 'cloze' || step.kind === 'fix'
        ? step.answer
        : step.kind === 'dictation'
          ? step.sentence
          : step.kind === 'write' || step.kind === 'lesson'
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
        kind: step.kind as 'translate' | 'write' | 'read' | 'compose',
        prompt:
          step.kind === 'translate'
            ? step.source
            : step.kind === 'read'
              ? step.q
              : step.kind === 'compose'
                ? step.word.sv
                : step.kind === 'write'
                  ? step.task
                  : '',
        reference: step.kind === 'translate' || step.kind === 'read' ? step.answer : '',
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
      {run.goal && (
        <p className="ac-muted">
          {l(T.goal)}: {run.goal}
        </p>
      )}
      {run.offline && run.index === 0 && <p className="ac-muted">{l(T.offlinePlan)}</p>}
      {(step.kind === 'fix' || step.kind === 'translate') && step.followUp && <p className="ac-practice-hint">{l(T.followUp)}</p>}
      <p className="ac-practice-prompt">
        {l(T.prompts[step.kind])}{' '}
        {(step.kind === 'recall' || step.kind === 'choice') && <strong>{step.word.meaning || step.word.sv}</strong>}
        {step.kind === 'translate' && <strong>{step.source}</strong>}
        {step.kind === 'write' && <strong>{step.task}</strong>}
        {step.kind === 'compose' && (
          <>
            <strong lang="sv">{step.word.sv}</strong>
            {step.word.meaning && <span className="ac-muted"> ({step.word.meaning})</span>}
          </>
        )}
        {step.kind === 'lesson' && <strong>{step.title}</strong>}
      </p>
      {step.kind === 'lesson' && (
        <div className="ac-practice-text">
          {step.explain.split(/\n+/).map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          {step.examples.map((x, i) => (
            <p key={'x' + i} lang="sv">
              <strong>{x}</strong>
            </p>
          ))}
          <div className="academy-actions">
            <button type="button" className="ac-btn primary" autoFocus onClick={() => onDone(step, { right: true, typed: '' })}>
              {l(T.understood)}
            </button>
          </div>
        </div>
      )}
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
      {step.kind === 'lesson' ? null : step.kind === 'choice' ? (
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
            {step.kind === 'write' || step.kind === 'translate' || step.kind === 'read' || step.kind === 'dictation' || step.kind === 'compose' ? (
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
          {'word' in step && step.word?.forms?.length ? (
            <p className="ac-muted" lang="sv">
              {l(T.forms)}: {step.word.forms.join(' · ')}
            </p>
          ) : null}
          {free && result.down && (step.kind === 'translate' || step.kind === 'read') && (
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
              {result.grade.tip && (
                <p className="ac-practice-hint">
                  <strong>{l(T.tip)}:</strong> {result.grade.tip}
                </p>
              )}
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
      <h2>{run.mode && run.mode !== 'today' ? `${l(T.modes[run.mode])} ✓` : l(T.done)}</h2>
      {run.resultLevel && (
        <p>
          {l(T.assessResult)} <strong>{run.resultLevel}</strong>
        </p>
      )}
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
              {w.forms?.length ? <span className="ac-muted"> · {w.forms.join(', ')}</span> : null}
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
        <h2>{l(T.notes)}</h2>
        {!journal.notes.length ? (
          <p className="ac-muted">{l(T.noNotes)}</p>
        ) : (
          <ul>
            {journal.notes.slice(0, 100).map(n => (
              <li key={n.id}>
                {n.text} <span className="ac-muted">· {n.added}</span>
              </li>
            ))}
          </ul>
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


function Trend({ locale, sessions, today }: { locale: Locale; sessions: Session[]; today: string }) {
  const l = (x: L) => x[locale]
  const rows = weeklyTrend(sessions, today, 6)
  return (
    <div className="ac-card">
      <h2>{l(T.trend)}</h2>
      {rows.map(r => (
        <div key={r.start}>
          <div className="space-progress">
            <span>
              {l(T.weekOf)} {r.start} · {r.days} {l(T.daysPractised)} · {r.minutes} {l(T.minutesTotal)}
            </span>
            <b>{r.accuracy == null ? '—' : Math.round(r.accuracy * 100) + '%'}</b>
          </div>
          <div className="progress-bar" role="img" aria-label={`${r.accuracy == null ? 0 : Math.round(r.accuracy * 100)}% ${l(T.rightShare)}`}>
            <i style={{ width: String(r.accuracy == null ? 0 : Math.round(r.accuracy * 100)) + '%' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** "My profile" in Academy: the practice journal as a report (week, trend over six weeks, mistakes, notes). */
export function AcademyPracticeReport({ locale, userId, onOpen }: { locale: Locale; userId: string; onOpen: () => void }) {
  const l = (x: L) => x[locale]
  const [journal, setJournal] = useState<Journal | null>(null)
  const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading')
  const today = dayKey()
  useEffect(() => {
    let live = true
    loadJournal(userId)
      .then(j => {
        if (!live) return
        setJournal(j)
        setState('ready')
      })
      .catch(() => live && setState('error'))
    return () => {
      live = false
    }
  }, [userId])
  if (state === 'loading')
    return (
      <div className="ac-card" role="status">
        <p>{l(T.loading)}</p>
        <div className="ac-practice-skeleton" aria-hidden="true" />
      </div>
    )
  if (state === 'error' || !journal)
    return (
      <div className="ac-card" role="alert">
        <p>{l(T.loadError)}</p>
      </div>
    )
  const level = journal.profile?.level ?? placementLevel()
  const mistakes = [...journal.mistakes].sort((a, b) => b.count - a.count || a.next.localeCompare(b.next)).slice(0, 5)
  return (
    <div className="ac-practice">
      <div className="ac-card">
        <h2>{l(T.reportTitle)}</h2>
        <p>
          {l(T.level)}: <strong>{level}</strong>
        </p>
        {!journal.sessions.length && <p className="ac-muted">{l(T.reportEmpty)}</p>}
        <div className="academy-actions">
          <button type="button" className="ac-btn primary" onClick={onOpen}>
            {l(T.openJournal)}
          </button>
        </div>
      </div>
      {journal.sessions.length > 0 && (
        <>
          <Progress
            locale={locale}
            report={weekly({ sessions: journal.sessions, mistakes: journal.mistakes, topics: journal.topics, words: journal.words, level, today })}
          />
          <Trend locale={locale} sessions={journal.sessions} today={today} />
          <div className="ac-card">
            <h2>{l(T.mistakes)}</h2>
            {!mistakes.length ? (
              <p className="ac-muted">{l(T.noMistakes)}</p>
            ) : (
              <ul>
                {mistakes.map(m => (
                  <li key={m.id}>
                    <span className="ac-chip">{l(T.types[m.type] ?? T.types.other)}</span>{' '}
                    <span lang="sv">
                      {m.wrong ? <s>{m.wrong}</s> : null} {m.wrong ? '→ ' : ''}
                      <strong>{m.right}</strong>
                    </span>{' '}
                    <span className="ac-muted">
                      ×{m.count} · {l(T.nextReview)}: {m.status === 'known' ? l(T.topicStatus.mastered) : m.next}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {journal.notes.length > 0 && (
              <>
                <h3>{l(T.latestNotes)}</h3>
                <ul>
                  {journal.notes.slice(0, 3).map(n => (
                    <li key={n.id}>{n.text}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}

const A = {
  title: { en: 'AI analysis', sv: 'AI-analys', fa: 'تحلیل هوش مصنوعی', de: 'KI-Analyse' },
  premium: { en: 'Premium', sv: 'Premium', fa: 'ویژه', de: 'Premium' },
  intro: {
    en: 'A deeper look at your journal by a stronger AI: strengths, weak areas and a seven-day plan.',
    sv: 'En djupare genomgång av din dagbok med en starkare AI: styrkor, svaga områden och en plan för sju dagar.',
    fa: 'بررسی دقیق‌تر دفتر تمرین با هوش مصنوعی قوی‌تر: نقاط قوت، نقاط ضعف و برنامهٔ هفت روز آینده.',
    de: 'Ein genauerer Blick auf dein Lernjournal mit einer stärkeren KI: Stärken, Schwächen und ein Sieben-Tage-Plan.'
  },
  locked: {
    en: 'Part of the premium plan (faster and more detailed AI). Ask the Academy admin to turn it on for you.',
    sv: 'Ingår i premiumplanen (snabbare och mer detaljerad AI). Be Academy-administratören att slå på den.',
    fa: 'این بخش در اشتراک ویژه است (هوش مصنوعی سریع‌تر و دقیق‌تر). از مدیر آکادمی بخواهید آن را برایتان فعال کند.',
    de: 'Teil des Premium-Plans (schnellere, genauere KI). Bitte die Academy-Verwaltung, ihn freizuschalten.'
  },
  run: { en: 'Analyse my journal', sv: 'Analysera min dagbok', fa: 'تحلیل دفتر تمرین من', de: 'Mein Journal analysieren' },
  again: { en: 'Analyse again', sv: 'Analysera igen', fa: 'تحلیل دوباره', de: 'Erneut analysieren' },
  busy: { en: 'Analysing…', sv: 'Analyserar…', fa: 'در حال تحلیل…', de: 'Analysiere…' },
  strengths: { en: 'Going well', sv: 'Går bra', fa: 'نقاط قوت', de: 'Läuft gut' },
  weak: { en: 'Work on', sv: 'Jobba med', fa: 'روی این‌ها کار کن', de: 'Daran arbeiten' },
  plan: { en: 'Next seven days', sv: 'Kommande sju dagar', fa: 'هفت روز آینده', de: 'Die nächsten sieben Tage' },
  level: { en: 'Estimated level', sv: 'Uppskattad nivå', fa: 'سطح تخمینی', de: 'Geschätztes Niveau' },
  from: { en: 'Analysis from', sv: 'Analys från', fa: 'تحلیل تاریخ', de: 'Analyse vom' },
  failed: { en: 'The analysis could not be made. Try again later.', sv: 'Analysen kunde inte göras. Försök igen senare.', fa: 'تحلیل انجام نشد. بعداً دوباره امتحان کنید.', de: 'Die Analyse ist fehlgeschlagen. Später erneut versuchen.' }
} satisfies Record<string, L>

function AiAnalysis({ locale, userId, level, summary }: { locale: Locale; userId: string; level: Level; summary: () => string }) {
  const l = (x: L) => x[locale]
  const [plan, setPlan] = useState<{ tier: 'free' | 'premium'; analysis: boolean } | null>(null)
  const [saved, setSaved] = useState<SavedAnalysis | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    void Promise.all([loadAiPlan(), loadLatestAnalysis(userId)]).then(([p, a]) => {
      if (!live) return
      setPlan(p)
      setSaved(a)
    })
    return () => {
      live = false
    }
  }, [userId])
  if (!plan) return null
  async function run() {
    setBusy(true)
    setError('')
    try {
      const result = await analyzeJournal({ level, explain: locale, summary: summary() })
      const next: SavedAnalysis = { ...result, date: dayKey() }
      setSaved(next)
      await saveItems(userId, [analysisRow(next)]).catch(() => undefined)
    } catch (e) {
      setError(e instanceof Error && e.message && e.message !== 'offline' ? e.message : l(A.failed))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="ac-card ac-practice-analysis">
      <h2>
        {l(A.title)} <span className="academy-badge">{l(A.premium)}</span>
      </h2>
      <p className="ac-muted">{l(A.intro)}</p>
      {!plan.analysis ? (
        <p>{l(A.locked)}</p>
      ) : (
        <div className="academy-actions">
          <button type="button" className="ac-btn primary" disabled={busy} onClick={() => void run()}>
            {busy ? l(A.busy) : saved ? l(A.again) : l(A.run)}
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {saved && (
        <div className="ac-practice-analysis-body">
          <p className="ac-muted">
            {l(A.from)} {saved.date}
            {saved.level ? ` · ${l(A.level)}: ${saved.level}` : ''}
          </p>
          <p>
            <strong>{saved.headline}</strong>
          </p>
          {saved.strengths.length > 0 && (
            <>
              <h3>{l(A.strengths)}</h3>
              <ul>
                {saved.strengths.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </>
          )}
          {saved.weaknesses.length > 0 && (
            <>
              <h3>{l(A.weak)}</h3>
              <ul>
                {saved.weaknesses.map((w, i) => (
                  <li key={i}>
                    <strong>{w.area}</strong>
                    {w.why ? ` · ${w.why}` : ''}
                    {w.practice ? <div className="ac-muted">{w.practice}</div> : null}
                  </li>
                ))}
              </ul>
            </>
          )}
          {saved.plan.length > 0 && (
            <>
              <h3>{l(A.plan)}</h3>
              <ol>
                {saved.plan.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  )
}
