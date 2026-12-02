/**
 * Ordberättelser — Swedish texts built from the word bank, tap-a-word
 * meanings in two languages of the reader's choice, and a spaced-repetition
 * deck made from the words the texts used.
 *
 * Plain data and pure functions only (no DOM, no network), so the behaviour is
 * checked without a browser (scripts/check-ord.ts).
 */
import { LANGS, type Lang } from '../db/langs'
import { variantsOf, type VocabEntry } from '../reading/library'

export const DAY = 864e5
export const MIN = 6e4

export const ORD_LEVELS = ['A1', 'A2', 'B1', 'B2'] as const
export type OrdLevel = (typeof ORD_LEVELS)[number]

export const ORD_MODES = [
  { id: 'story', label: 'Berättelse' },
  { id: 'sweden', label: 'Fakta om Sverige' },
  { id: 'world', label: 'Världen' },
  { id: 'science', label: 'Vetenskap' },
  { id: 'news', label: 'Nyhetsöversikt' },
  { id: 'any', label: 'Överraska mig' },
] as const
export type OrdModeId = (typeof ORD_MODES)[number]['id']
export const CONCRETE_MODES: readonly OrdModeId[] = ['story', 'sweden', 'world', 'science', 'news']

/** The languages the word popup can show: every language in the app. */
export const POPUP_LANGS: readonly Lang[] = LANGS

export const key = (s: string) => String(s ?? '').trim().toLocaleLowerCase()

export function isOrdMode(v: unknown): v is OrdModeId {
  return ORD_MODES.some((m) => m.id === v)
}

/** Meaning of one word form in each language that has been asked for so far. */
export interface OrdGloss {
  base?: string
  pos?: string
  form?: string
  /** language code → meaning */
  m: Partial<Record<Lang, string>>
}

export interface OrdStory {
  id: string
  title: string
  titleEn: string
  paragraphs: string[]
  /** English translation, paragraph by paragraph. */
  en: string[]
  used: string[]
  grammar: { example: string; note: string }[]
  mode: OrdModeId
  level: string
  /** word form (lower case) → meaning per language */
  glossary: Record<string, OrdGloss>
  starred: boolean
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export interface OrdCard {
  /** key(sv) of the list entry; also the row id. */
  id: string
  sv: string
  en: string
  de: string
  forms: string
  lvl: string
  ctx: string
  sid: string
  add: number
  due: number
  /** interval in days */
  ivl: number
  ease: number
  reps: number
  lapses: number
  last: number
  updatedAt: number
  deletedAt?: number
}

export interface DayLog { n: number; again: number; hard: number; good: number; easy: number; nw: number }

export interface OrdState {
  /** how many times each list word has been used in a text, by key(sv) */
  counts: Record<string, number>
  history: string[]
  mode: OrdModeId
  levels: OrdLevel[]
  /** the two languages shown when a word is tapped */
  popupLangs: [Lang, Lang]
  cardDir: 'sv' | 'en'
  newPerDay: number
  days: Record<string, DayLog>
  updatedAt: number
}

export const DEFAULT_STATE: OrdState = {
  counts: {}, history: [], mode: 'story', levels: ['A2'], popupLangs: ['en', 'de'],
  cardDir: 'sv', newPerDay: 20, days: {}, updatedAt: 0,
}

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v)
}

/** Reads a stored/synced state defensively; anything unexpected falls back to the default. */
export function normaliseState(raw: unknown): OrdState {
  const s: OrdState = { ...DEFAULT_STATE, counts: {}, history: [], days: {}, levels: [...DEFAULT_STATE.levels], popupLangs: [...DEFAULT_STATE.popupLangs] as [Lang, Lang] }
  if (!raw || typeof raw !== 'object') return s
  const r = raw as Record<string, unknown>
  if (r.counts && typeof r.counts === 'object') {
    for (const [k, v] of Object.entries(r.counts as Record<string, unknown>)) if (typeof v === 'number' && v > 0) s.counts[k] = v
  }
  if (Array.isArray(r.history)) s.history = r.history.filter((x): x is string => typeof x === 'string').slice(-12)
  if (isOrdMode(r.mode)) s.mode = r.mode
  if (Array.isArray(r.levels)) {
    const l = ORD_LEVELS.filter((x) => (r.levels as unknown[]).includes(x))
    if (l.length) s.levels = l
  }
  if (Array.isArray(r.popupLangs) && r.popupLangs.length === 2 && r.popupLangs.every(isLang)) s.popupLangs = [r.popupLangs[0], r.popupLangs[1]] as [Lang, Lang]
  if (r.cardDir === 'sv' || r.cardDir === 'en') s.cardDir = r.cardDir
  if (typeof r.newPerDay === 'number' && r.newPerDay > 0 && r.newPerDay <= 200) s.newPerDay = Math.round(r.newPerDay)
  if (r.days && typeof r.days === 'object') {
    for (const [d, v] of Object.entries(r.days as Record<string, Partial<DayLog>>)) {
      if (v && typeof v === 'object') s.days[d] = { n: v.n ?? 0, again: v.again ?? 0, hard: v.hard ?? 0, good: v.good ?? 0, easy: v.easy ?? 0, nw: v.nw ?? 0 }
    }
  }
  if (typeof r.updatedAt === 'number') s.updatedAt = r.updatedAt
  return s
}

// ---------------------------------------------------------------------------
// Picking the words a new text must use
// ---------------------------------------------------------------------------

/** Stable identity of a word-bank entry inside this feature. */
export const wordKey = (w: Pick<VocabEntry, 'sv'>) => key(w.sv)

/**
 * The least-practised words first (ties broken at random), limited to the
 * chosen levels. Falls back to the whole bank when the levels hold too few.
 */
export function pickWords(
  bank: readonly VocabEntry[], counts: Record<string, number>, levels: readonly string[], n: number,
  random: () => number = Math.random,
): VocabEntry[] {
  let pool = bank.filter((w) => levels.includes(w.l))
  if (pool.length < n) pool = [...bank]
  return pool
    .map((w) => ({ w, c: counts[wordKey(w)] ?? 0, r: random() }))
    .sort((a, b) => a.c - b.c || a.r - b.r)
    .slice(0, n)
    .map((x) => x.w)
}

/** Dictionary-form spellings of an entry that may appear in a text. */
export function formsOf(sv: string): string[] {
  return variantsOf({ id: 0, sv, en: '', de: '', l: '', t: '' })
}

// ---------------------------------------------------------------------------
// Cards and scheduling
// ---------------------------------------------------------------------------

export function newCard(w: { sv: string; en?: string; de?: string; forms?: string; lvl?: string }, ctx: string, sid: string, now = Date.now()): OrdCard {
  return {
    id: key(w.sv), sv: w.sv, en: w.en ?? '', de: w.de ?? '', forms: w.forms ?? '', lvl: w.lvl ?? '',
    ctx, sid, add: now, due: 0, ivl: 0, ease: 2.5, reps: 0, lapses: 0, last: 0, updatedAt: now,
  }
}

/** Grades: 1 Igen (again), 2 Svårt, 3 Bra, 4 Lätt. */
export function schedule(c: OrdCard, g: 1 | 2 | 3 | 4, now: number): OrdCard {
  const n = { ...c }
  const learning = c.reps === 0 || c.ivl < 1
  if (g === 1) {
    if (!learning) { n.lapses = (c.lapses || 0) + 1; n.ease = Math.max(1.3, c.ease - 0.2) }
    n.ivl = 0; n.due = now + MIN
  } else if (learning) {
    n.ivl = g === 2 ? 1 : g === 3 ? (c.reps === 0 ? 2 : 1) : 4
    if (c.lapses && g === 3) n.ivl = 1
  } else {
    if (g === 2) { n.ivl = Math.max(1, c.ivl * 1.2); n.ease = Math.max(1.3, c.ease - 0.15) }
    if (g === 3) n.ivl = c.ivl * c.ease
    if (g === 4) { n.ivl = c.ivl * c.ease * 1.3; n.ease = c.ease + 0.15 }
  }
  if (g > 1) { n.ivl = Math.min(365, Math.round(n.ivl * 10) / 10); n.due = now + n.ivl * DAY }
  n.reps = (c.reps || 0) + 1; n.last = now; n.updatedAt = now
  return n
}

export type CardStatus = 'new' | 'learn' | 'young' | 'mature'
export const status = (c: OrdCard): CardStatus => (c.reps === 0 ? 'new' : c.ivl < 7 ? 'learn' : c.ivl < 21 ? 'young' : 'mature')
export const fmtIvl = (c: OrdCard) => (c.ivl < 1 ? '<1 min' : c.ivl < 30 ? Math.round(c.ivl) + ' d' : c.ivl < 365 ? Math.round(c.ivl / 30) + ' mo' : '1 y')

export const dayKey = (t: number) => {
  const d = new Date(t)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}
export const endOfToday = (now = Date.now()) => { const d = new Date(now); d.setHours(23, 59, 59, 999); return d.getTime() }
const blankDay = (): DayLog => ({ n: 0, again: 0, hard: 0, good: 0, easy: 0, nw: 0 })

/** Today's log, created when missing. Mutates `state.days`. */
export function todayLog(state: OrdState, now = Date.now()): DayLog {
  const k = dayKey(now)
  return state.days[k] ?? (state.days[k] = blankDay())
}

/** Due reviews first, with one new card after every three reviews. Returns card ids. */
export function buildQueue(cards: readonly OrdCard[], state: OrdState, now = Date.now()): string[] {
  const eod = endOfToday(now)
  const live = cards.filter((c) => !c.deletedAt)
  const due = live.filter((c) => c.reps > 0 && c.due <= eod).sort((a, b) => a.due - b.due)
  const newLeft = Math.max(0, state.newPerDay - (state.days[dayKey(now)]?.nw ?? 0))
  const fresh = live.filter((c) => c.reps === 0).sort((a, b) => a.add - b.add).slice(0, newLeft)
  const q: string[] = []
  let i = 0, j = 0
  while (i < due.length || j < fresh.length) {
    for (let r = 0; r < 3 && i < due.length; r++) q.push(due[i++].id)
    if (j < fresh.length) q.push(fresh[j++].id)
  }
  return q
}

/**
 * Applies a grade: returns the rescheduled card and updates the day log.
 * The caller re-queues an "Igen" card a few places down.
 */
export function applyGrade(card: OrdCard, g: 1 | 2 | 3 | 4, state: OrdState, now = Date.now()): OrdCard {
  const wasNew = card.reps === 0
  const next = schedule(card, g, now)
  const log = todayLog(state, now)
  log.n++
  log[(['again', 'hard', 'good', 'easy'] as const)[g - 1]]++
  if (wasNew) log.nw++
  const keys = Object.keys(state.days).sort()
  while (keys.length > 120) delete state.days[keys.shift()!]
  state.updatedAt = now
  return next
}

export interface Summary {
  streak: number
  today: number
  remembered7: number | null
  byStatus: Record<CardStatus, number>
  total: number
}

export function summarise(cards: readonly OrdCard[], state: OrdState, now = Date.now()): Summary {
  const live = cards.filter((c) => !c.deletedAt)
  let streak = 0
  const t = new Date(now)
  if (!state.days[dayKey(t.getTime())]?.n) t.setDate(t.getDate() - 1)
  while (state.days[dayKey(t.getTime())]?.n) { streak++; t.setDate(t.getDate() - 1) }
  let n7 = 0, a7 = 0
  for (let i = 0; i < 7; i++) { const d = state.days[dayKey(now - i * DAY)]; if (d) { n7 += d.n; a7 += d.again } }
  const byStatus: Record<CardStatus, number> = { new: 0, learn: 0, young: 0, mature: 0 }
  for (const c of live) byStatus[status(c)]++
  return {
    streak, today: state.days[dayKey(now)]?.n ?? 0,
    remembered7: n7 ? Math.round((1 - a7 / n7) * 100) : null, byStatus, total: live.length,
  }
}

/** Cards due on each of the next 7 days (today includes everything overdue). */
export function forecast(cards: readonly OrdCard[], now = Date.now()): number[] {
  const live = cards.filter((c) => !c.deletedAt && c.reps > 0)
  return Array.from({ length: 7 }, (_, i) => {
    const s = new Date(now); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() + i)
    const e = s.getTime() + DAY
    return live.filter((c) => (i === 0 ? c.due < e : c.due >= s.getTime() && c.due < e)).length
  })
}

export function hardest(cards: readonly OrdCard[], n = 10): OrdCard[] {
  return cards.filter((c) => !c.deletedAt && (c.lapses > 0 || (c.reps > 0 && c.ease < 2.3)))
    .sort((a, b) => b.lapses - a.lapses || a.ease - b.ease).slice(0, n)
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

export const TOKEN_RE = /(\p{L}+(?:[-'’:]\p{L}+)*)/u

export function tokensOf(text: string): string[] {
  return text.match(/\p{L}+(?:[-'’:]\p{L}+)*/gu) ?? []
}

export function sentencesOf(st: Pick<OrdStory, 'title' | 'paragraphs'>): string[] {
  return [st.title, ...st.paragraphs].flatMap((p) => p.split(/(?<=[.!?])\s+/))
}

/** The sentence of the text that contains one of the word's forms. */
export function contextFor(st: Pick<OrdStory, 'title' | 'paragraphs'>, forms: readonly string[]): string {
  const set = new Set(forms)
  for (const s of sentencesOf(st)) {
    const toks = tokensOf(s).map(key)
    if (toks.some((t) => set.has(t) || forms.some((f) => f.length > 3 && t.startsWith(f.slice(0, Math.max(4, f.length - 2)))))) return s.trim().slice(0, 240)
  }
  return ''
}

export const storyIndexLine = (s: OrdStory) => ({ id: s.id, title: s.title, titleEn: s.titleEn, mode: s.mode, level: s.level, createdAt: s.createdAt, starred: s.starred })

/** Which of the chosen popup languages still lack a meaning for this form. */
export function missingLangs(g: OrdGloss | undefined, langs: readonly Lang[]): Lang[] {
  return langs.filter((l) => !g?.m?.[l])
}

/**
 * Merges new glossary answers into a story's glossary (never dropping a
 * language that was already fetched). Keys are lower-cased word forms.
 */
export function mergeGlossary(into: Record<string, OrdGloss>, answer: Record<string, Partial<OrdGloss> & { m?: Partial<Record<Lang, string>> }>): void {
  for (const [form, g] of Object.entries(answer)) {
    if (!g || typeof g !== 'object') continue
    const k = key(form)
    const cur = into[k] ?? (into[k] = { m: {} })
    if (g.base && !cur.base) cur.base = String(g.base)
    if (g.pos && !cur.pos) cur.pos = String(g.pos)
    if (g.form !== undefined && !cur.form) cur.form = String(g.form)
    for (const l of LANGS) {
      const v = g.m?.[l]
      if (typeof v === 'string' && v.trim()) cur.m[l] = v.trim()
    }
  }
}

// ---------------------------------------------------------------------------
// Custom list (CSV / tab separated): Swedish in a column named Swedish/Svenska or the first column
// ---------------------------------------------------------------------------

const HEAD: Record<'sv' | 'en' | 'de' | 'lvl', RegExp> = {
  sv: /^(sv|svenska|swedish|schwedisch|swe|سوئدی)$/i,
  en: /^(en|eng|english|engelska|englisch|انگلیسی)$/i,
  de: /^(de|ger|german|deutsch|tyska|آلمانی)$/i,
  lvl: /^(level|nivå|niveau|lvl)$/i,
}

export function parseCustomRows(rows: string[][]): VocabEntry[] {
  rows = rows.filter((r) => r.some((c) => String(c).trim() !== ''))
  if (!rows.length) return []
  const found: Partial<Record<keyof typeof HEAD, number>> = {}
  rows[0].forEach((h, i) => {
    for (const k of Object.keys(HEAD) as (keyof typeof HEAD)[]) if (HEAD[k].test(String(h).trim()) && found[k] == null) found[k] = i
  })
  const hasHead = Object.keys(found).length > 0
  if (hasHead && found.sv == null) return []
  const idx = hasHead ? { sv: found.sv ?? 0, en: found.en ?? -1, de: found.de ?? -1, lvl: found.lvl ?? -1 } : { sv: 0, en: 1, de: 2, lvl: -1 }
  const g = (r: string[], i: number) => (i >= 0 ? String(r[i] ?? '').trim() : '')
  const seen = new Set<string>()
  const out: VocabEntry[] = []
  for (const r of rows.slice(hasHead ? 1 : 0)) {
    const sv = g(r, idx.sv)
    if (!sv || seen.has(key(sv))) continue
    seen.add(key(sv))
    const lvl = g(r, idx.lvl).toUpperCase()
    out.push({ id: out.length + 1, sv, en: g(r, idx.en), de: g(r, idx.de), l: (ORD_LEVELS as readonly string[]).includes(lvl) ? lvl : 'X', t: '' })
  }
  return out
}
