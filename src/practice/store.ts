// Daily practice: reading and writing the learner's data on the server (table public.practice_items, owner-only)
// and calling /api/practice. The Academy never opens the App's on-device database (D-04); the App's words and review
// history are read from their synced copies (public.entries, public.concepts, public.cards).
import { authConfigured, supabase } from '../auth/supabase'
import {
  PRACTICE_LANG,
  type AppWord,
  type BankWord,
  type Level,
  type Mistake,
  type Note,
  type MistakeType,
  type Minutes,
  type PracticeWord,
  type Profile,
  type Session,
  type Tap,
  type Topic,
  wordKey
} from './model'

export interface Journal {
  profile: Profile | null
  words: PracticeWord[]
  taps: Tap[]
  mistakes: Mistake[]
  topics: Topic[]
  sessions: Session[]
  notes: Note[]
}

type Kind = 'word' | 'tap' | 'mistake' | 'topic' | 'session' | 'profile' | 'note' | 'analysis'
type Row = { kind: Kind; id: string; payload: unknown }

export async function loadJournal(userId: string, lang = PRACTICE_LANG): Promise<Journal> {
  const rows: Row[] = []
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase()
      .from('practice_items')
      .select('kind,id,payload')
      .eq('user_id', userId)
      .eq('lang', lang)
      .range(from, from + 999)
    if (error) throw new Error(error.message)
    rows.push(...((data ?? []) as Row[]))
    if (!data || data.length < 1000) break
  }
  const of = <T,>(kind: Kind) => rows.filter(r => r.kind === kind).map(r => r.payload as T)
  return {
    profile: of<Profile>('profile')[0] ?? null,
    words: of<PracticeWord>('word'),
    taps: of<Tap>('tap'),
    mistakes: of<Mistake>('mistake'),
    topics: of<Topic>('topic'),
    sessions: of<Session>('session').sort((a, b) => b.date.localeCompare(a.date)),
    notes: of<Note>('note').sort((a, b) => b.added.localeCompare(a.added))
  }
}

export async function saveItems(
  userId: string,
  items: { kind: Kind; id: string; payload: unknown }[],
  lang = PRACTICE_LANG
): Promise<void> {
  if (!items.length) return
  const now = new Date().toISOString()
  const { error } = await supabase()
    .from('practice_items')
    .upsert(
      items.map(i => ({ user_id: userId, lang, kind: i.kind, id: i.id.slice(0, 200), updated_at: now, payload: i.payload })),
      { onConflict: 'user_id,lang,kind,id' }
    )
  if (error) throw new Error(error.message)
}

export const saveProfile = (userId: string, profile: Profile) => saveItems(userId, [{ kind: 'profile', id: 'main', payload: profile }])
export const wordRow = (w: PracticeWord) => ({ kind: 'word' as const, id: w.key, payload: w })
export const mistakeRow = (m: Mistake) => ({ kind: 'mistake' as const, id: m.id, payload: m })
export const topicRow = (t: Topic) => ({ kind: 'topic' as const, id: t.id, payload: t })
export const sessionRow = (s: Session) => ({ kind: 'session' as const, id: s.date, payload: s })
export const noteRow = (n: Note) => ({ kind: 'note' as const, id: n.id, payload: n })

/** The learner's own Swedish words from the App (synced copy), with how often the App's review forgot each one. */
export async function loadAppWords(userId: string, lang = PRACTICE_LANG): Promise<AppWord[]> {
  const entries: { concept_id: string; headword: string; meaning: string | null; example: string | null; updated_at: string }[] = []
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase()
      .from('entries')
      .select('concept_id,headword,meaning,example,updated_at')
      .eq('user_id', userId)
      .eq('lang', lang)
      .range(from, from + 999)
    if (error) throw new Error(error.message)
    entries.push(...((data ?? []) as typeof entries))
    if (!data || data.length < 1000) break
  }
  if (!entries.length) return []
  const concepts = new Map<string, { deleted: boolean; seed: string | null; created: string }>()
  const cards = new Map<string, number>()
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase()
      .from('concepts')
      .select('id,deleted_at,seed_id,created_at')
      .eq('user_id', userId)
      .range(from, from + 999)
    if (error) throw new Error(error.message)
    for (const c of (data ?? []) as { id: string; deleted_at: string | null; seed_id: string | null; created_at: string }[])
      concepts.set(c.id, { deleted: Boolean(c.deleted_at), seed: c.seed_id, created: c.created_at })
    if (!data || data.length < 1000) break
  }
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase()
      .from('cards')
      .select('concept_id,lapses')
      .eq('user_id', userId)
      .eq('lang', lang)
      .range(from, from + 999)
    if (error) throw new Error(error.message)
    for (const c of (data ?? []) as { concept_id: string; lapses: number }[])
      cards.set(c.concept_id, Math.max(cards.get(c.concept_id) ?? 0, c.lapses ?? 0))
    if (!data || data.length < 1000) break
  }
  return entries
    .filter(e => concepts.get(e.concept_id) && !concepts.get(e.concept_id)!.deleted && e.headword)
    .map(e => ({
      sv: e.headword,
      meaning: e.meaning ?? '',
      example: e.example ?? undefined,
      lapses: cards.get(e.concept_id) ?? 0,
      added: (concepts.get(e.concept_id)!.created || e.updated_at).slice(0, 10),
      seedId: concepts.get(e.concept_id)!.seed
    }))
}

/**
 * The 5000-word Swedish bank shipped with the reading library, plus the words an admin added in Admin Studio
 * (table practice_bank_words; an admin word replaces a shipped word with the same headword). Used to fill a short
 * list at the learner's level. Either source may fail on its own; the other is still used.
 */
export async function loadBank(): Promise<BankWord[]> {
  const [shipped, admin] = await Promise.all([loadShippedBank(), loadAdminBank()])
  if (!admin.length) return shipped
  const byKey = new Map(shipped.map(w => [w.sv.toLocaleLowerCase(), w]))
  for (const w of admin) byKey.set(w.sv.toLocaleLowerCase(), w)
  return [...byKey.values()]
}

async function loadShippedBank(): Promise<BankWord[]> {
  try {
    const res = await fetch('/reading/vocab.json')
    if (!res.ok) return []
    const rows = (await res.json()) as { sv: string; en: string; l: string; t?: string; f?: string[]; x?: string[] }[]
    return rows
      .filter(r => r.sv && r.l)
      .map(r => ({ sv: r.sv, en: r.en, level: r.l, example: r.x?.[0], forms: r.f, pos: r.t }))
  } catch {
    return []
  }
}

async function loadAdminBank(): Promise<BankWord[]> {
  if (!authConfigured) return []
  try {
    const { data, error } = await supabase()
      .from('practice_bank_words')
      .select('word,en,level,pos,forms,example')
      .eq('lang', 'sv')
      .limit(10000)
    if (error || !data) return []
    return (data as { word: string; en: string; level: string; pos: string; forms: string[]; example: string }[]).map(r => ({
      sv: r.word,
      en: r.en,
      level: r.level,
      example: r.example || undefined,
      forms: r.forms?.length ? r.forms : undefined,
      pos: r.pos || undefined
    }))
  } catch {
    return []
  }
}

/**
 * A word tapped while reading (Reading Library, Ordberättelser): tapping means the meaning was not known, so the
 * word joins the practice list even if it was never added to "my words". Silent: a failure never disturbs reading.
 */
export async function recordTap(input: { word: string; base?: string; meaning?: string }): Promise<void> {
  if (!authConfigured) return
  try {
    const { data } = await supabase().auth.getSession()
    const userId = data.session?.user.id
    if (!userId) return
    const base = (input.base || input.word).trim()
    const id = wordKey(base)
    if (!id) return
    const existing = await supabase()
      .from('practice_items')
      .select('payload')
      .eq('user_id', userId)
      .eq('lang', PRACTICE_LANG)
      .eq('kind', 'tap')
      .eq('id', id)
      .maybeSingle()
    const old = (existing.data?.payload ?? null) as Tap | null
    const tap: Tap = {
      word: input.word.trim(),
      base,
      meaning: input.meaning?.trim() || old?.meaning || '',
      count: (old?.count ?? 0) + 1,
      at: new Date().toISOString()
    }
    await saveItems(userId, [{ kind: 'tap', id, payload: tap }])
  } catch {
    /* reading goes on; the tap is just not counted */
  }
}

// ---------------------------------------------------------------------------
// /api/practice
// ---------------------------------------------------------------------------
export interface BuildResult {
  /** again: a fresh sentence on the same rule, given right after a wrong answer. */
  fix: { sentence: string; answer: string; hint: string; rule: string; type: MistakeType; topic: string; again: { sentence: string; answer: string; hint: string } | null }[]
  translate: { source: string; answer: string; topic: string; level: Level | ''; again: { source: string; answer: string } | null }[]
  lesson: { topic: string; title: string; explain: string; examples: string[] } | null
  examples: { word: string; sentence: string; form: string }[]
  text: { title: string; body: string; questions: { q: string; answer: string }[] } | null
  write: { task: string; length: string; helpers: string[] } | null
}
export interface GradeResult {
  ok: boolean
  score: number
  corrected: string
  errors: { type: MistakeType; wrong: string; right: string; why: string; topic: string }[]
  better: string
  note: string
  /** A teaching point worth keeping in the journal, or ''. */
  tip: string
}

export class PracticeAiError extends Error {}

async function callPractice<T>(body: unknown): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (authConfigured) {
    const { data } = await supabase().auth.getSession()
    if (data.session?.access_token) headers.authorization = `Bearer ${data.session.access_token}`
  }
  let res: Response
  try {
    res = await fetch('/api/practice', { method: 'POST', headers, body: JSON.stringify(body) })
  } catch {
    throw new PracticeAiError('offline')
  }
  if (!res.ok) {
    let detail = ''
    try {
      detail = ((await res.json()) as { error?: string }).error ?? ''
    } catch {
      /* not JSON */
    }
    throw new PracticeAiError(detail || `Request failed (${res.status}).`)
  }
  return (await res.json()) as T
}

export const buildItems = (body: {
  level: Level
  explain: string
  theme: string
  words: { sv: string; meaning: string }[]
  topics: string[]
  mistakes: { type: string; wrong: string; right: string; rule: string }[]
  counts: { fix: number; translate: number; read: number; write: number; examples: number; lesson?: number; assess?: number }
  /** Grammar mode: the lesson topic every exercise practises. */
  lessonTopic?: string
}) => callPractice<BuildResult>({ action: 'build', ...body })

export const gradeAnswer = (body: {
  level: Level
  explain: string
  kind: 'translate' | 'write' | 'read' | 'compose'
  prompt: string
  reference?: string
  answer: string
  text?: string
}) => callPractice<GradeResult>({ action: 'grade', ...body })

export interface AnalysisResult {
  headline: string
  level: Level | ''
  strengths: string[]
  weaknesses: { area: string; why: string; practice: string }[]
  plan: string[]
}
export interface SavedAnalysis extends AnalysisResult {
  date: string
}

export const analyzeJournal = (body: { level: Level; explain: string; summary: string }) =>
  callPractice<AnalysisResult>({ action: 'analyze', ...body })

/** The latest saved analysis (one row per day; the newest wins). Missing kind or table: null. */
export async function loadLatestAnalysis(userId: string, lang = PRACTICE_LANG): Promise<SavedAnalysis | null> {
  if (!authConfigured) return null
  try {
    const { data } = await supabase()
      .from('practice_items')
      .select('payload')
      .eq('user_id', userId)
      .eq('lang', lang)
      .eq('kind', 'analysis')
      .order('id', { ascending: false })
      .limit(1)
    return ((data?.[0] as { payload?: SavedAnalysis } | undefined)?.payload ?? null) as SavedAnalysis | null
  } catch {
    return null
  }
}
export const analysisRow = (a: SavedAnalysis) => ({ kind: 'analysis' as const, id: a.date, payload: a })

/** The signed-in learner's AI plan: premium (set by an admin; admins too) or free. Any failure: free. */
export async function loadAiPlan(): Promise<{ tier: 'free' | 'premium'; until: string | null; analysis: boolean }> {
  const free = { tier: 'free' as const, until: null, analysis: false }
  if (!authConfigured) return free
  try {
    const { data, error } = await supabase().rpc('practice_ai_plan')
    if (error || !data) return free
    const d = data as { tier?: string; until?: string | null; ai?: { analysis?: boolean } }
    const tier = d.tier === 'premium' ? 'premium' : 'free'
    return { tier, until: d.until ?? null, analysis: tier === 'premium' && d.ai?.analysis !== false }
  } catch {
    return free
  }
}

export type { Minutes }
