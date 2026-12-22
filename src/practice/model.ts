// Daily practice: pure logic (no database, no React). Used by the Academy "Today's practice" screen and by
// scripts/check-practice.ts. Modelled on the owner's practice journal: words live in one list, mistakes live in the
// journal with a type, both come back after 1, 3, 7 and 14 days, and a right answer after 14 days means "known".

export const PRACTICE_LANG = 'sv'
export const LEVELS = ['A1', 'A2', 'B1', 'B2'] as const
export type Level = (typeof LEVELS)[number]
export const MINUTES = [10, 20, 30] as const
export type Minutes = (typeof MINUTES)[number]
export type Explain = 'en' | 'sv' | 'fa' | 'de'

export const INTERVALS = [1, 3, 7, 14] as const
export type Status = 'new' | 'practising' | 'known'
export interface Schedule {
  status: Status
  /** Days until the next review, one of INTERVALS (0 = never reviewed). */
  interval: number
  /** Next review day, YYYY-MM-DD. */
  next: string
}

export const MISTAKE_TYPES = [
  'word_order',
  'preposition',
  'gender',
  'verb_tense',
  'agreement',
  'pronoun',
  'spelling',
  'vocabulary',
  'other'
] as const
export type MistakeType = (typeof MISTAKE_TYPES)[number]
/** Rule mistakes get one hint and a second try before the answer is shown; spelling and word choice do not. */
export const RULE_TYPES: ReadonlySet<MistakeType> = new Set([
  'word_order',
  'preposition',
  'gender',
  'verb_tense',
  'agreement',
  'pronoun'
])

export type WordSource = 'mine' | 'tap' | 'mistake' | 'level' | 'lesson'
export interface PracticeWord extends Schedule {
  key: string
  sv: string
  meaning: string
  example?: string
  sources: WordSource[]
  /** Wrong answers in practice. */
  errors: number
  /** Times the App's review forgot it (FSRS lapses), read only. */
  lapses: number
  level?: string
  /** Inflected forms from the word bank, e.g. ['en bil', 'bilen', 'bilar', 'bilarna'] or the verb's main forms. */
  forms?: string[]
  /** Part of speech from the word bank: noun, verb, adj, ... */
  pos?: string
  added: string
  seen?: string
}

export interface Mistake extends Schedule {
  id: string
  type: MistakeType
  wrong: string
  right: string
  rule: string
  count: number
  first: string
  last: string
  topic?: string
}

export interface Topic {
  id: string
  status: 'todo' | 'practising' | 'mastered'
  /** Distinct days with a right answer since the last mistake. Three days = mastered. */
  goodDays: string[]
}

export type Skill = 'vocab' | 'grammar' | 'writing' | 'reading' | 'listening'
export const SKILLS: readonly Skill[] = ['vocab', 'grammar', 'writing', 'reading', 'listening']
export interface Session {
  date: string
  minutes: number
  planned: number
  done: number
  bySkill: Partial<Record<Skill, { correct: number; total: number }>>
  newMistakes: number
  newWords: number
}

export interface Profile {
  level: Level
  minutes: Minutes
  /** How the level was set: the Academy level check, the five-sentence check here, or chosen by hand. */
  levelFrom?: 'placement' | 'assess' | 'manual'
}

/** A teaching point worth keeping (from a grammar lesson or a correction), shown in the journal. */
export interface Note {
  id: string
  text: string
  topic?: string
  added: string
}
export function noteId(text: string): string {
  return normalise(text).slice(0, 120)
}
/** Adds a note unless the same text is already there. */
export function addNote(list: readonly Note[], text: string, today: string, topic?: string): { list: Note[]; row: Note | null } {
  const clean = text.trim()
  const id = noteId(clean)
  if (!id || list.some(n => n.id === id)) return { list: [...list], row: null }
  const row: Note = { id, text: clean, added: today, ...(topic ? { topic } : {}) }
  return { list: [row, ...list], row }
}

/**
 * What a practice session is. 'today' is the mixed daily test; the others are the single-skill modes of the
 * practice routine (sentence, writing, reading, grammar, vocabulary, review) and the five-sentence level check.
 */
export const MODES = ['today', 'sentence', 'writing', 'reading', 'grammar', 'vocabulary', 'review', 'assess'] as const
export type Mode = (typeof MODES)[number]

export type StepKind = 'recall' | 'choice' | 'cloze' | 'fix' | 'translate' | 'read' | 'dictation' | 'write' | 'lesson' | 'compose'
export const STEP_SKILL: Record<StepKind, Skill> = {
  recall: 'vocab',
  choice: 'vocab',
  cloze: 'vocab',
  fix: 'grammar',
  translate: 'writing',
  read: 'reading',
  dictation: 'listening',
  write: 'writing',
  lesson: 'grammar',
  compose: 'writing'
}
/** Steps that need the model (to write the item or to grade the answer). */
export const AI_STEPS: ReadonlySet<StepKind> = new Set(['fix', 'translate', 'read', 'write', 'lesson', 'compose'])

// ---------------------------------------------------------------------------
// The roadmap to B1: grammar points in teaching order. Titles in the four Academy languages.
// ---------------------------------------------------------------------------
export const ROADMAP: readonly { id: string; level: Level; title: Record<Explain, string> }[] = [
  { id: 'present', level: 'A1', title: { en: 'Present tense (-ar, -er, -r)', sv: 'Presens', fa: 'زمان حال', de: 'Präsens' } },
  { id: 'v2', level: 'A1', title: { en: 'Verb second (V2) word order', sv: 'Rak och omvänd ordföljd (V2)', fa: 'جای فعل در جمله (V2)', de: 'Verb an zweiter Stelle (V2)' } },
  { id: 'gender', level: 'A1', title: { en: 'en / ett nouns', sv: 'En- och ett-ord', fa: 'اسم‌های en و ett', de: 'en- und ett-Wörter' } },
  { id: 'definite', level: 'A1', title: { en: 'Definite forms (-en, -et, -na)', sv: 'Bestämd form', fa: 'شکل معرفه', de: 'Bestimmte Form' } },
  { id: 'plural', level: 'A2', title: { en: 'Plural groups', sv: 'Plural', fa: 'جمع بستن اسم', de: 'Pluralgruppen' } },
  { id: 'adjective', level: 'A2', title: { en: 'Adjective agreement', sv: 'Adjektivets böjning', fa: 'هماهنگی صفت', de: 'Adjektivbeugung' } },
  { id: 'modal', level: 'A2', title: { en: 'Modal verb + infinitive (kan, vill, måste)', sv: 'Modala hjälpverb + infinitiv', fa: 'فعل کمکی + مصدر', de: 'Modalverb + Infinitiv' } },
  { id: 'past', level: 'A2', title: { en: 'Past tense (preteritum)', sv: 'Preteritum', fa: 'گذشته‌ی ساده', de: 'Präteritum' } },
  { id: 'perfect', level: 'A2', title: { en: 'Perfect tense (har + supinum)', sv: 'Perfekt', fa: 'ماضی نقلی', de: 'Perfekt' } },
  { id: 'future', level: 'A2', title: { en: 'Future (ska / kommer att)', sv: 'Futurum', fa: 'آینده', de: 'Futur' } },
  { id: 'pronoun', level: 'A2', title: { en: 'Object and possessive pronouns (sin / hans)', sv: 'Pronomen (sin/hans)', fa: 'ضمیر مفعولی و ملکی', de: 'Pronomen (sin/hans)' } },
  { id: 'preposition', level: 'A2', title: { en: 'Prepositions (i, på, till, för, om)', sv: 'Prepositioner', fa: 'حروف اضافه', de: 'Präpositionen' } },
  { id: 'subclause', level: 'B1', title: { en: 'Subordinate clauses (att, som, när, eftersom)', sv: 'Bisatser', fa: 'جمله‌ی پیرو', de: 'Nebensätze' } },
  { id: 'inte', level: 'B1', title: { en: 'Where "inte" goes in a subordinate clause', sv: 'Inte i bisats', fa: 'جای inte در جمله‌ی پیرو', de: 'Stellung von „inte“ im Nebensatz' } },
  { id: 'reflexive', level: 'B1', title: { en: 'Reflexive verbs', sv: 'Reflexiva verb', fa: 'فعل‌های بازتابی', de: 'Reflexive Verben' } },
  { id: 'comparison', level: 'B1', title: { en: 'Comparison of adjectives', sv: 'Komparation', fa: 'صفت تفضیلی و عالی', de: 'Steigerung' } },
  { id: 'passive', level: 'B1', title: { en: 's-passive', sv: 's-passiv', fa: 'مجهول با s', de: 's-Passiv' } },
  { id: 'pluperfect', level: 'B1', title: { en: 'Pluperfect (hade + supinum)', sv: 'Pluskvamperfekt', fa: 'ماضی بعید', de: 'Plusquamperfekt' } }
]
const TOPIC_OF_TYPE: Partial<Record<MistakeType, string>> = {
  word_order: 'v2',
  preposition: 'preposition',
  gender: 'gender',
  verb_tense: 'past',
  agreement: 'adjective',
  pronoun: 'pronoun'
}

// ---------------------------------------------------------------------------
// Days
// ---------------------------------------------------------------------------
export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear(),
    m = String(date.getMonth() + 1).padStart(2, '0'),
    d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}
export function daysBetween(a: string, b: string): number {
  const [ya, ma, da] = a.split('-').map(Number),
    [yb, mb, db] = b.split('-').map(Number)
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 864e5)
}

// ---------------------------------------------------------------------------
// Spaced review: 1, 3, 7, 14 days. Right without help moves one step on; wrong or helped starts again at 1 day.
// A right answer after the 14-day step means known; a known item still comes back after 30 days.
// ---------------------------------------------------------------------------
export function review<T extends Schedule>(item: T, right: boolean, today: string): T {
  if (!right) return { ...item, status: 'practising', interval: 1, next: addDays(today, 1) }
  if (item.interval >= 14) return { ...item, status: 'known', interval: 14, next: addDays(today, 30) }
  const next = INTERVALS.find(i => i > item.interval) ?? 14
  return { ...item, status: 'practising', interval: next, next: addDays(today, next) }
}
export const isDue = (item: Schedule, today: string) => item.next <= today

// ---------------------------------------------------------------------------
// Answers
// ---------------------------------------------------------------------------
export function normalise(value: string): string {
  return value
    .normalize('NFC')
    .toLocaleLowerCase('sv')
    .replace(/[.,!?;:"“”«»()¿¡]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
/** Every accepted spelling of a bank or user headword: "den / det (-en)" → ["den", "det"]; leading en/ett/att is optional. */
export function variants(headword: string): string[] {
  const out = new Set<string>()
  for (const part of headword.replace(/\(.*?\)/g, '').split(/[/,;]/)) {
    const v = normalise(part)
    if (!v) continue
    out.add(v)
    out.add(v.replace(/^(en|ett|att)\s+/, ''))
  }
  return [...out].filter(Boolean)
}
export function sameAnswer(typed: string, expected: string): boolean {
  const t = normalise(typed).replace(/^(en|ett|att)\s+/, '')
  return t.length > 0 && variants(expected).some(v => v === t || v.replace(/^(en|ett|att)\s+/, '') === t)
}
/** Lemma used as the list key: first variant without article. */
export function wordKey(headword: string): string {
  return variants(headword).find(v => !/^(en|ett|att)\s/.test(v)) ?? normalise(headword)
}

/** A gap in `sentence` where `word` (or an inflected form starting with its stem) stands. */
export function clozeFrom(
  sentence: string,
  headword: string
): { before: string; after: string; answer: string } | null {
  const stems = variants(headword)
    .map(v => v.replace(/^(en|ett|att)\s+/, ''))
    .filter(v => v.length >= 2 && !v.includes(' '))
  const tokens = sentence.split(/(\s+)/)
  for (let i = 0; i < tokens.length; i++) {
    const clean = normalise(tokens[i])
    if (!clean) continue
    const exact = stems.some(s => clean === s)
    const stem = stems.some(s => s.length >= 4 && clean.startsWith(s.slice(0, Math.max(4, s.length - 1))))
    if (exact || stem) {
      const m = tokens[i].match(/^([^\p{L}]*)([\p{L}-]+)([^\p{L}]*)$/u)
      if (!m) continue
      return {
        before: tokens.slice(0, i).join('') + m[1],
        after: m[3] + tokens.slice(i + 1).join(''),
        answer: m[2]
      }
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Seeded randomness so a day's plan is stable (resume after reload, tests).
// ---------------------------------------------------------------------------
export function rng(seed: string): () => number {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}
export function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// ---------------------------------------------------------------------------
// The word list: one row per word, whatever the sources.
// ---------------------------------------------------------------------------
export interface AppWord {
  sv: string
  meaning: string
  example?: string
  lapses: number
  added: string
  seedId?: string | null
}
export interface Tap {
  word: string
  base: string
  meaning: string
  count: number
  at: string
}
export interface BankWord {
  sv: string
  en: string
  level: string
  example?: string
  forms?: string[]
  pos?: string
}

export function mergeWords(input: {
  app: readonly AppWord[]
  taps: readonly Tap[]
  saved: readonly PracticeWord[]
  bank?: readonly BankWord[]
  level?: Level
  today: string
  /** Bank words are added only while the list is shorter than this. */
  minimum?: number
}): PracticeWord[] {
  const byKey = new Map<string, PracticeWord>()
  const blank = (sv: string, meaning: string, added: string): PracticeWord => ({
    key: wordKey(sv),
    sv,
    meaning,
    sources: [],
    errors: 0,
    lapses: 0,
    added,
    status: 'new',
    interval: 0,
    next: input.today
  })
  const add = (sv: string, meaning: string, added: string, source: WordSource, extra: Partial<PracticeWord> = {}) => {
    const key = wordKey(sv)
    if (!key) return
    const row = byKey.get(key) ?? blank(sv, meaning, added)
    if (!row.meaning && meaning) row.meaning = meaning
    if (!row.example && extra.example) row.example = extra.example
    if (extra.lapses) row.lapses = Math.max(row.lapses, extra.lapses)
    if (extra.level && !row.level) row.level = extra.level
    if (!row.sources.includes(source)) row.sources.push(source)
    byKey.set(key, row)
  }
  for (const w of input.app) {
    const source: WordSource = !w.seedId ? 'mine' : w.seedId.startsWith('lesson:') ? 'lesson' : 'level'
    add(w.sv, w.meaning, w.added, source, { example: w.example, lapses: w.lapses })
    if (w.lapses >= 2) add(w.sv, w.meaning, w.added, 'mistake')
  }
  for (const t of input.taps) add(t.base || t.word, t.meaning, t.at.slice(0, 10), 'tap')
  for (const s of input.saved) {
    const row = byKey.get(s.key)
    const merged: PracticeWord = row
      ? { ...row, ...s, sources: [...new Set([...row.sources, ...s.sources])], lapses: Math.max(row.lapses, s.lapses ?? 0), example: s.example || row.example, meaning: s.meaning || row.meaning }
      : s
    if (merged.errors > 0 && !merged.sources.includes('mistake')) merged.sources.push('mistake')
    byKey.set(s.key, merged)
  }
  const minimum = input.minimum ?? 40
  if (input.bank && input.level && byKey.size < minimum) {
    const allowed = new Set(LEVELS.slice(0, LEVELS.indexOf(input.level) + 1))
    for (const b of input.bank) {
      if (byKey.size >= minimum) break
      if (!allowed.has(b.level as Level) || byKey.has(wordKey(b.sv))) continue
      add(b.sv, b.en, input.today, 'level', { example: b.example, level: b.level })
    }
  }
  if (input.bank?.length) {
    // Forms and part of speech from the bank, for any word that matches a bank headword or one of its forms.
    const byForm = new Map<string, BankWord>()
    for (const b of input.bank) {
      if (!b.forms?.length && !b.pos) continue
      for (const f of [b.sv, ...(b.forms ?? []).slice(0, 1)]) {
        const k = wordKey(f)
        if (k && !byForm.has(k)) byForm.set(k, b)
      }
    }
    for (const row of byKey.values()) {
      if (row.forms?.length) continue
      const b = byForm.get(row.key)
      if (!b) continue
      if (b.forms?.length) row.forms = b.forms
      if (b.pos) row.pos = b.pos
    }
  }
  return [...byKey.values()]
}

/** Words for today, most useful first: due reviews, words with mistakes, tapped words, own new words, then the rest. */
export function pickWords(words: readonly PracticeWord[], n: number, today: string, random: () => number): PracticeWord[] {
  const score = (w: PracticeWord) => {
    if (w.status === 'known') return isDue(w, today) ? 30 : -1
    let s = 0
    if (w.interval > 0 && isDue(w, today)) s += 100 + Math.min(30, daysBetween(w.next, today))
    if (w.sources.includes('mistake')) s += 40 + Math.min(20, w.errors * 5 + w.lapses * 3)
    if (w.sources.includes('tap')) s += 30
    if (w.status === 'new' && (w.sources.includes('mine') || w.sources.includes('lesson'))) s += 20
    if (w.status === 'new' && w.sources.includes('level')) s += 10
    if (w.interval > 0 && !isDue(w, today)) s -= 200
    return s + random() * 5
  }
  return words
    .map(w => ({ w, s: score(w) }))
    .filter(x => x.s >= 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map(x => x.w)
}

// ---------------------------------------------------------------------------
// The journal
// ---------------------------------------------------------------------------
export function mistakeId(type: MistakeType, right: string): string {
  return type + ':' + normalise(right).slice(0, 120)
}
export function addMistake(
  list: readonly Mistake[],
  m: { type: MistakeType; wrong: string; right: string; rule: string; topic?: string },
  today: string
): { list: Mistake[]; row: Mistake; isNew: boolean } {
  const id = mistakeId(m.type, m.right)
  const old = list.find(x => x.id === id)
  const row: Mistake = old
    ? { ...old, wrong: m.wrong || old.wrong, rule: m.rule || old.rule, count: old.count + 1, last: today, status: 'practising', interval: 1, next: addDays(today, 1) }
    : {
        id,
        type: m.type,
        wrong: m.wrong,
        right: m.right,
        rule: m.rule,
        topic: m.topic ?? TOPIC_OF_TYPE[m.type],
        count: 1,
        first: today,
        last: today,
        status: 'practising',
        interval: 1,
        next: addDays(today, 1)
      }
  return { list: [row, ...list.filter(x => x.id !== id)], row, isNew: !old }
}

export function topicResult(topic: Topic, right: boolean, today: string): Topic {
  if (!right) return { ...topic, status: 'practising', goodDays: [] }
  const goodDays = topic.goodDays.includes(today) ? topic.goodDays : [...topic.goodDays, today]
  return { ...topic, goodDays, status: goodDays.length >= 3 ? 'mastered' : 'practising' }
}

/** Grammar points for today: topics of due mistakes first, then the next unfinished roadmap points at or below the level. */
export function nextTopics(topics: readonly Topic[], mistakes: readonly Mistake[], level: Level, today: string, n: number): string[] {
  const status = new Map(topics.map(t => [t.id, t.status]))
  const out: string[] = []
  const push = (id?: string) => {
    if (id && !out.includes(id) && ROADMAP.some(r => r.id === id)) out.push(id)
  }
  for (const m of [...mistakes].filter(m => isDue(m, today)).sort((a, b) => b.count - a.count)) push(m.topic)
  const reach = LEVELS.indexOf(level) + 1
  for (const r of ROADMAP) {
    if (LEVELS.indexOf(r.level) > reach) continue
    if (status.get(r.id) !== 'mastered') push(r.id)
  }
  return out.slice(0, n)
}

// ---------------------------------------------------------------------------
// The plan for one session
// ---------------------------------------------------------------------------
export const PLAN: Record<Minutes, Record<StepKind, number>> = {
  10: { recall: 3, choice: 1, cloze: 2, fix: 2, translate: 1, read: 1, dictation: 0, write: 0, lesson: 0, compose: 0 },
  20: { recall: 4, choice: 2, cloze: 3, fix: 3, translate: 2, read: 2, dictation: 2, write: 0, lesson: 0, compose: 0 },
  30: { recall: 5, choice: 3, cloze: 4, fix: 4, translate: 3, read: 3, dictation: 2, write: 1, lesson: 0, compose: 0 }
}

/**
 * Steps of a single-skill mode, in order. Sentence: five sentences to translate. Writing: one task. Reading: one text
 * with up to four questions. Grammar: a short lesson then five exercises, from recognising to building. Vocabulary:
 * up to five words, each as recall, gap and own sentence. Review: due words and due mistakes. Assess: five sentences
 * from easy to hard. Without the model, the modes that need it fall back to word steps.
 */
export function modeKinds(mode: Exclude<Mode, 'today'>, aiAvailable: boolean, input: { words: number; dueWords: number; dueMistakes: number }): StepKind[] {
  const repeat = (k: StepKind, n: number) => Array.from({ length: Math.max(0, n) }, () => k)
  const wordsOnly = (n: number) => repeat('recall', Math.min(n, Math.max(1, input.words)))
  if (mode === 'sentence') return aiAvailable ? repeat('translate', 5) : wordsOnly(5)
  if (mode === 'assess') return aiAvailable ? repeat('translate', 5) : []
  if (mode === 'writing') return aiAvailable ? ['write'] : wordsOnly(5)
  if (mode === 'reading') return aiAvailable ? repeat('read', 4) : wordsOnly(5)
  if (mode === 'grammar') return aiAvailable ? ['lesson', ...repeat('fix', 5)] : wordsOnly(5)
  if (mode === 'vocabulary') {
    const n = Math.min(5, Math.max(1, input.words))
    const one: StepKind[] = aiAvailable ? ['recall', 'cloze', 'compose'] : ['recall', 'cloze']
    return Array.from({ length: n }, () => one).flat()
  }
  // review: due words first (at most 8), then up to 4 due mistakes as gap sentences.
  const words = Math.min(8, Math.max(input.dueWords, input.dueMistakes ? 0 : 3))
  const mistakes = aiAvailable ? Math.min(4, input.dueMistakes) : 0
  return [...repeat('recall', Math.ceil(words / 2)), ...repeat('choice', Math.floor(words / 2)), ...repeat('fix', mistakes)]
}

/** Five-sentence level check: a level counts when its sentences and every easier one were right. */
export const ASSESS_LEVELS: readonly Level[] = ['A1', 'A1', 'A2', 'A2', 'B1']
export function levelFromAssess(results: readonly { level: Level; right: boolean }[]): Level {
  let reached: Level = 'A1'
  for (const lv of LEVELS) {
    const at = results.filter(r => r.level === lv)
    if (!at.length) break
    if (at.every(r => r.right)) reached = lv
    else break
  }
  return reached
}

/** Days since the last practice day (Infinity when there is none). */
export function daysAway(sessions: readonly Session[], today: string): number {
  const last = sessions.filter(s => s.done > 0 && s.date < today).map(s => s.date).sort().at(-1)
  return last ? daysBetween(last, today) : Infinity
}
/** After a break of three days or more the daily test starts with a light review: quick word steps first. */
export function lightStart(kinds: readonly StepKind[]): StepKind[] {
  const quick = kinds.filter(k => k === 'recall' || k === 'choice')
  const rest = kinds.filter(k => k !== 'recall' && k !== 'choice')
  return [...quick.slice(0, 3), ...rest.slice(0, 2), ...quick.slice(3), ...rest.slice(2)]
}

/** Order the steps so no kind comes more than twice in a row and quick word steps break up the harder ones. */
export function vary(kinds: readonly StepKind[], random: () => number): StepKind[] {
  const left = new Map<StepKind, number>()
  for (const k of kinds) left.set(k, (left.get(k) ?? 0) + 1)
  const out: StepKind[] = []
  while (out.length < kinds.length) {
    const last = out.at(-1),
      last2 = out.at(-2)
    const options = [...left.entries()].filter(([k, n]) => n > 0 && !(k === last && k === last2))
    const pool = options.length ? options : [...left.entries()].filter(([, n]) => n > 0)
    // Prefer the kind with most left so long runs do not pile up at the end, with a little chance.
    pool.sort((a, b) => b[1] - a[1] + (random() - 0.5) * 1.5)
    const pick = pool.find(([k]) => k !== last) ?? pool[0]
    out.push(pick[0])
    left.set(pick[0], pick[1] - 1)
  }
  // The text and the writing task sit in the second half, after a warm-up.
  return out
}

export function planKinds(minutes: Minutes, aiAvailable: boolean, haveWords: number): StepKind[] {
  const counts = { ...PLAN[minutes] }
  if (!aiAvailable) {
    counts.recall += counts.fix + counts.translate
    counts.cloze += counts.read
    counts.dictation += counts.write + (minutes === 10 ? 1 : 0)
    counts.fix = counts.translate = counts.read = counts.write = 0
  }
  const kinds: StepKind[] = []
  for (const k of Object.keys(counts) as StepKind[]) for (let i = 0; i < counts[k]; i++) kinds.push(k)
  // With very few words, trade word steps for grammar ones rather than repeating one word.
  const wordSteps = kinds.filter(k => k === 'recall' || k === 'choice' || k === 'cloze' || k === 'dictation').length
  if (haveWords < wordSteps) {
    let extra = wordSteps - haveWords
    for (let i = kinds.length - 1; i >= 0 && extra > 0; i--) {
      if (kinds[i] === 'recall' || kinds[i] === 'choice') {
        kinds[i] = aiAvailable ? 'fix' : 'cloze'
        extra--
      }
    }
  }
  return kinds
}

/** Three wrong options for a multiple-choice word step, taken from other words in the list. */
export function choiceOptions(target: PracticeWord, pool: readonly PracticeWord[], random: () => number): string[] {
  const others = shuffle(
    pool.filter(w => w.key !== target.key && w.sv && normalise(w.meaning) !== normalise(target.meaning)),
    random
  )
    .slice(0, 3)
    .map(w => w.sv)
  return shuffle([target.sv, ...others], random)
}

// ---------------------------------------------------------------------------
// Weekly report: from the journal only.
// ---------------------------------------------------------------------------
export function weekly(input: {
  sessions: readonly Session[]
  mistakes: readonly Mistake[]
  topics: readonly Topic[]
  words: readonly PracticeWord[]
  level: Level
  today: string
}) {
  const inRange = (s: Session, from: number, to: number) => {
    const d = daysBetween(s.date, input.today)
    return d >= from && d < to
  }
  const thisWeek = input.sessions.filter(s => inRange(s, 0, 7)),
    lastWeek = input.sessions.filter(s => inRange(s, 7, 14))
  const accuracy = (list: readonly Session[], skill: Skill) => {
    let c = 0,
      t = 0
    for (const s of list) {
      c += s.bySkill[skill]?.correct ?? 0
      t += s.bySkill[skill]?.total ?? 0
    }
    return t ? c / t : null
  }
  const skills = SKILLS.map(skill => ({ skill, now: accuracy(thisWeek, skill), before: accuracy(lastWeek, skill) }))
  const mastered = input.topics.filter(t => t.status === 'mastered' && t.goodDays.some(d => daysBetween(d, input.today) < 7)).map(t => t.id)
  const top = [...input.mistakes].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last)).slice(0, 3)
  let streak = 0
  const days = new Set(input.sessions.filter(s => s.done > 0).map(s => s.date))
  for (let d = days.has(input.today) ? input.today : addDays(input.today, -1); days.has(d); d = addDays(d, -1)) streak++
  return {
    days: new Set(thisWeek.filter(s => s.done > 0).map(s => s.date)).size,
    minutes: thisWeek.reduce((n, s) => n + (s.done > 0 ? s.minutes : 0), 0),
    skills,
    mastered,
    known: input.words.filter(w => w.status === 'known').length,
    practising: input.words.filter(w => w.status === 'practising').length,
    top,
    next: nextTopics(input.topics, input.mistakes, input.level, input.today, 1)[0] ?? null,
    streak
  }
}

/**
 * Progress over the last weeks, oldest first: one row per 7-day block ending today, with practice days, minutes and
 * the share of right answers overall and per skill. Built from the session log only.
 */
export function weeklyTrend(sessions: readonly Session[], today: string, weeks = 6) {
  const rows = []
  for (let w = weeks - 1; w >= 0; w--) {
    const list = sessions.filter(s => {
      const d = daysBetween(s.date, today)
      return d >= w * 7 && d < (w + 1) * 7 && s.done > 0
    })
    const bySkill: Partial<Record<Skill, number | null>> = {}
    let c = 0,
      t = 0
    for (const skill of SKILLS) {
      let sc = 0,
        st = 0
      for (const s of list) {
        sc += s.bySkill[skill]?.correct ?? 0
        st += s.bySkill[skill]?.total ?? 0
      }
      bySkill[skill] = st ? sc / st : null
      c += sc
      t += st
    }
    rows.push({
      start: addDays(today, -(w * 7 + 6)),
      days: new Set(list.map(s => s.date)).size,
      minutes: list.reduce((n, s) => n + s.minutes, 0),
      accuracy: t ? c / t : null,
      answers: t,
      bySkill
    })
  }
  return rows
}

/**
 * Compact text summary of the journal for the premium AI analysis (/api/practice action "analyze"): the last 14
 * sessions, the 12 most frequent mistakes, topic states and word counts. At most 6000 characters.
 */
export function journalSummary(input: {
  sessions: readonly Session[]
  mistakes: readonly Mistake[]
  topics: readonly Topic[]
  words: readonly PracticeWord[]
  level: Level
}): string {
  const lines: string[] = [`Level now: ${input.level}`]
  const sessions = [...input.sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14)
  lines.push(`Sessions (${input.sessions.length} in total, newest first):`)
  for (const s of sessions) {
    const skills = SKILLS.filter(k => s.bySkill[k]?.total)
      .map(k => `${k} ${s.bySkill[k]!.correct}/${s.bySkill[k]!.total}`)
      .join(', ')
    lines.push(`- ${s.date}: ${s.minutes} min, ${s.done}/${s.planned} steps${skills ? `; ${skills}` : ''}; new mistakes ${s.newMistakes}`)
  }
  const mistakes = [...input.mistakes].sort((a, b) => b.count - a.count).slice(0, 12)
  lines.push('Recurring mistakes (type, count, wrong → right):')
  for (const m of mistakes) lines.push(`- ${m.type} ×${m.count}: "${m.wrong}" → "${m.right}"${m.rule ? ` (${m.rule})` : ''}`)
  const by = (st: Topic['status']) => input.topics.filter(t => t.status === st).map(t => t.id).join(', ') || '—'
  lines.push(`Topics mastered: ${by('mastered')}`, `Topics practising: ${by('practising')}`)
  const known = input.words.filter(w => w.status === 'known').length
  const hard = [...input.words].sort((a, b) => b.errors + b.lapses - (a.errors + a.lapses)).slice(0, 10).filter(w => w.errors + w.lapses > 0)
  lines.push(`Words: ${input.words.length} in list, ${known} known.${hard.length ? ` Hardest: ${hard.map(w => w.sv).join(', ')}` : ''}`)
  return lines.join('\n').slice(0, 6000)
}
