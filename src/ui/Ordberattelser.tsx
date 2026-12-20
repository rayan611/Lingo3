import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId } from '../db/db'
import { LANGUAGES, type Lang } from '../db/langs'
import type { Settings } from '../db/types'
import { authConfigured, supabase } from '../auth/supabase'
import { AiUnavailableError, aiErrorText, aiDownStatus } from '../ai/unavailable'
import { addRelatedWord } from '../ai/expand'
import { recordTap } from '../practice/store'
import { parseDelimited, sniffDelimiter } from '../lib/csv'
import { buildIndex, loadVocab, lookupWord, type VocabEntry, type VocabIndex } from '../reading/library'
import {
  CONCRETE_MODES, DEFAULT_STATE, ORD_LEVELS, ORD_MODES, POPUP_LANGS, TOKEN_RE, applyGrade, buildQueue, contextFor, dayKey,
  forecast, fmtIvl, formsOf, hardest, key, mergeGlossary, missingLangs, newCard, normaliseState, parseCustomRows, pickWords,
  schedule, status, summarise, tokensOf, wordKey, type OrdCard, type OrdGloss, type OrdLevel, type OrdState, type OrdStory,
} from '../ord/ord'
import { SpeakButton } from './SpeakButton'

/**
 * Ordberättelser: Swedish texts built from the word bank, a tap-a-word card in
 * two languages of the reader's choice, flashcards made from the words each
 * text used, and a progress page. Texts, cards and progress sync with the
 * account (public.ord_items).
 */
type View = 'lasa' | 'kort' | 'framsteg'
const CUSTOM_KEY = 'lingo3.ord.custom'
const STATE_ID = 'main'
const langName = (l: Lang) => `${LANGUAGES[l].native} (${LANGUAGES[l].name})`

async function authHeaders(): Promise<Record<string, string>> {
  const h: Record<string, string> = { 'content-type': 'application/json' }
  if (authConfigured) {
    const { data } = await supabase().auth.getSession()
    if (data.session?.access_token) h.authorization = `Bearer ${data.session.access_token}`
  }
  return h
}

async function callOrd<T>(body: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch('/api/ord', { method: 'POST', headers: await authHeaders(), body: JSON.stringify(body) })
  } catch {
    throw new AiUnavailableError('You are offline — this needs the network.')
  }
  if (!res.ok) {
    let detail = ''
    try { const b = (await res.json()) as { error?: string }; detail = b.error ?? '' } catch { /* not JSON */ }
    if (aiDownStatus(res.status)) throw new AiUnavailableError(detail || `Request failed (${res.status}).`)
    throw new Error(detail || `Request failed (${res.status}).`)
  }
  return (await res.json()) as T
}

export function Ordberattelser({ settings }: { settings: Settings }) {
  const [view, setView] = useState<View>('lasa')
  const [bank, setBank] = useState<VocabEntry[]>([])
  const [custom, setCustom] = useState<VocabEntry[] | null>(() => {
    try { const raw = localStorage.getItem(CUSTOM_KEY); return raw ? (JSON.parse(raw) as VocabEntry[]) : null } catch { return null }
  })
  const [useCustom, setUseCustom] = useState(false)
  const [loadError, setLoadError] = useState('')

  const stored = useLiveQuery(() => db.ordState.get(STATE_ID), [])
  const cards = useLiveQuery(() => db.ordCards.toArray(), [], [] as OrdCard[])
  const stories = useLiveQuery(async () => (await db.ordStories.orderBy('createdAt').reverse().toArray()).filter((s) => !s.deletedAt), [], [] as OrdStory[])
  const state = useMemo(() => normaliseState(stored), [stored])
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => { loadVocab().then(setBank, (e) => setLoadError(String(e?.message ?? e))) }, [])

  const words = useCustom && custom ? custom : bank
  const index: VocabIndex = useMemo(() => buildIndex(words.length ? words : bank), [words, bank])

  /** Writes a changed copy of the state; the sync picks it up from updatedAt. */
  const patchState = useCallback(async (fn: (s: OrdState) => void) => {
    const next = normaliseState(stateRef.current)
    fn(next)
    next.updatedAt = Date.now()
    stateRef.current = next
    await db.ordState.put({ id: STATE_ID, ...next })
  }, [])

  const saveCards = useCallback(async (list: OrdCard[]) => { if (list.length) await db.ordCards.bulkPut(list) }, [])

  const dueBadge = useMemo(() => {
    const eod = new Date(); eod.setHours(23, 59, 59, 999)
    const due = cards.filter((c) => !c.deletedAt && c.reps > 0 && c.due <= eod.getTime()).length
    const fresh = Math.min(cards.filter((c) => !c.deletedAt && c.reps === 0).length, Math.max(0, state.newPerDay - (state.days[dayKey(Date.now())]?.nw ?? 0)))
    return due + fresh
  }, [cards, state])

  return (
    <section className="ord" aria-labelledby="ord-title">
      <h2 id="ord-title">Ord<em>berättelser</em></h2>
      <p className="muted small">Swedish texts built from your word bank. Tap any word to see it in two languages you choose.</p>
      <nav className="ord-tabs" role="tablist" aria-label="Ordberättelser sections">
        {([['lasa', 'Läsa'], ['kort', 'Kort'], ['framsteg', 'Framsteg']] as [View, string][]).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'is-active' : undefined} onClick={() => setView(id)}>
            {label}{id === 'kort' && dueBadge > 0 && <span className="badge"> {dueBadge}</span>}
          </button>
        ))}
      </nav>
      {loadError && <p role="alert" className="muted">The word bank could not be loaded: {loadError}</p>}
      {view === 'lasa' && (
        <Reader settings={settings} state={state} patchState={patchState} words={words} bank={bank} index={index} stories={stories}
          cards={cards} saveCards={saveCards} custom={custom} useCustom={useCustom}
          onCustom={(list) => { setCustom(list); setUseCustom(!!list); try { if (list) localStorage.setItem(CUSTOM_KEY, JSON.stringify(list)); else localStorage.removeItem(CUSTOM_KEY) } catch { /* private mode */ } }}
          onToggleCustom={setUseCustom} />
      )}
      {view === 'kort' && <Deck state={state} cards={cards} patchState={patchState} saveCards={saveCards} settings={settings} goRead={() => setView('lasa')} goProgress={() => setView('framsteg')} />}
      {view === 'framsteg' && <Progress state={state} cards={cards} words={words} />}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Läsa
// ---------------------------------------------------------------------------

type PatchFn = (fn: (s: OrdState) => void) => Promise<void>

function Reader({ settings, state, patchState, words, bank, index, stories, cards, saveCards, custom, useCustom, onCustom, onToggleCustom }: {
  settings: Settings; state: OrdState; patchState: PatchFn; words: VocabEntry[]; bank: VocabEntry[]; index: VocabIndex
  stories: OrdStory[]; cards: OrdCard[]; saveCards: (c: OrdCard[]) => Promise<void>
  custom: VocabEntry[] | null; useCustom: boolean; onCustom: (l: VocabEntry[] | null) => void; onToggleCustom: (v: boolean) => void
}) {
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [glossBusy, setGlossBusy] = useState(false)
  const [error, setError] = useState('')
  const [showEn, setShowEn] = useState(true)
  const [picked, setPicked] = useState<{ word: string; k: string } | null>(null)
  const pick = (w: string) => {
    setPicked({ word: w, k: key(w) })
    // A tapped word joins the Academy practice list (signed-in only, silent on failure).
    const hit = lookupWord(index, w)?.[0]
    void recordTap({ word: w, base: hit ? hit.sv.replace(/\(.*?\)/g, '').split('/')[0].replace(/^(en|ett|att)\s+/i, '').trim() : undefined, meaning: hit?.en })
  }
  const [filter, setFilter] = useState<'all' | 'starred'>('all')
  const [note, setNote] = useState('')
  const ctl = useRef<AbortController | null>(null)

  const current = stories.find((s) => s.id === currentId) ?? null
  useEffect(() => { if (!currentId && stories.length) setCurrentId(stories[0].id) }, [stories, currentId])

  const langs = state.popupLangs
  const targets = useMemo(() => {
    const s = new Set<string>()
    for (const sv of current?.used ?? []) for (const v of formsOf(sv)) s.add(v)
    return s
  }, [current])

  /** Fetches meanings in the given languages for every word form of a story. */
  const loadGloss = useCallback(async (story: OrdStory, want: readonly Lang[]) => {
    const forms = [...new Set(tokensOf([story.title, ...story.paragraphs].join(' ')).map(key))]
    const need = forms.filter((f) => missingLangs(story.glossary[f], want).length)
    if (!need.length) return
    const lacking = want.filter((l) => need.some((f) => !story.glossary[f]?.m?.[l]))
    setGlossBusy(true)
    try {
      const text = [story.title, ...story.paragraphs].join('\n')
      const chunks: string[][] = []
      for (let i = 0; i < need.length; i += 100) chunks.push(need.slice(i, i + 100))
      const answers = await Promise.all(chunks.map((c) => callOrd<{ glossary: Record<string, OrdGloss> }>({ action: 'gloss', text, forms: c, langs: lacking })))
      const fresh = await db.ordStories.get(story.id)
      if (!fresh) return
      for (const a of answers) mergeGlossary(fresh.glossary, a.glossary)
      fresh.updatedAt = Date.now()
      await db.ordStories.put(fresh)
    } catch (e) {
      setNote(aiErrorText(e, 'Word meanings'))
    } finally { setGlossBusy(false) }
  }, [])

  async function generate() {
    setError(''); setNote('')
    if (!words.length) { setError('The word list has not loaded yet.'); return }
    const mode = state.mode === 'any' ? CONCRETE_MODES[Math.floor(Math.random() * CONCRETE_MODES.length)] : state.mode
    const targetsPicked = pickWords(words, state.counts, state.levels, 18)
    ctl.current = new AbortController(); setBusy(true); setPicked(null)
    try {
      const out = await callOrd<{ title: string; title_en: string; paragraphs: string[]; en: string[]; used: string[]; grammar: { example: string; note: string }[] }>({
        action: 'story', mode, levels: state.levels, langs,
        words: targetsPicked.map((w) => ({ sv: w.sv, en: w.en })), avoid: state.history.slice(-8),
      })
      const byKey = new Map(targetsPicked.map((w) => [wordKey(w), w]))
      const usedWords: VocabEntry[] = []
      for (const u of out.used) {
        const w = byKey.get(key(u))
        if (w && !usedWords.includes(w)) usedWords.push(w)
      }
      const now = Date.now()
      const story: OrdStory = {
        id: newId(), title: out.title, titleEn: out.title_en, paragraphs: out.paragraphs, en: out.en, used: usedWords.map((w) => w.sv),
        grammar: out.grammar, mode: mode, level: state.levels.join('+'), glossary: {}, starred: false, createdAt: now, updatedAt: now,
      }
      await db.ordStories.put(story)
      const newCards: OrdCard[] = []
      for (const w of usedWords) {
        if (cards.some((c) => c.id === wordKey(w) && !c.deletedAt)) continue
        newCards.push(newCard({ sv: w.sv, en: w.en, de: w.de, forms: (w.f ?? []).join(' · '), lvl: w.l }, contextFor(story, formsOf(w.sv)), story.id, now))
      }
      await saveCards(newCards)
      await patchState((s) => {
        for (const w of usedWords) s.counts[wordKey(w)] = (s.counts[wordKey(w)] ?? 0) + 1
        s.history = [...s.history, story.title].slice(-12)
      })
      setCurrentId(story.id)
      void loadGloss(story, langs)
    } catch (e) {
      setError(aiErrorText(e, 'Writing a text'))
    } finally { setBusy(false); ctl.current = null }
  }

  function chooseLang(slot: 0 | 1, lang: Lang) {
    const next: [Lang, Lang] = [...langs] as [Lang, Lang]
    next[slot] = lang
    void patchState((s) => { s.popupLangs = next })
    if (current) void loadGloss(current, next)
  }

  async function toggleStar(s: OrdStory) { await db.ordStories.put({ ...s, starred: !s.starred, updatedAt: Date.now() }) }
  async function remove(s: OrdStory) {
    await db.ordStories.put({ ...s, deletedAt: Date.now(), updatedAt: Date.now() })
    if (currentId === s.id) setCurrentId(null)
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setError('')
    if (/\.xlsx?$|\.ods$/i.test(file.name)) { setError('Save the list as CSV (File → Save as → CSV) and choose it again.'); return }
    const text = await file.text()
    const list = parseCustomRows(parseDelimited(text, sniffDelimiter(text)))
    if (!list.length) { setError('No Swedish words found in that file.'); return }
    onCustom(list)
  }

  const shown = stories.filter((s) => filter === 'all' || s.starred)
  const meta = [ORD_MODES.find((m) => m.id === current?.mode)?.label, current?.level].filter(Boolean).join(' · ')

  return (
    <div className="ord-read">
      <div className="panel ord-controls">
        <p className="small muted">{words.filter((w) => (state.counts[wordKey(w)] ?? 0) > 0).length} of {words.length} words practised · {useCustom ? 'your uploaded list' : 'word bank'}</p>
        <div className="tag-row" role="group" aria-label="Text type">
          {ORD_MODES.map((m) => <button key={m.id} type="button" aria-pressed={state.mode === m.id} className={`chip ${state.mode === m.id ? 'chip-on' : ''}`} onClick={() => void patchState((s) => { s.mode = m.id })}>{m.label}</button>)}
        </div>
        <div className="tag-row" role="group" aria-label="Level">
          {ORD_LEVELS.map((l: OrdLevel) => {
            const on = state.levels.includes(l)
            return <button key={l} type="button" aria-pressed={on} className={`chip ${on ? 'chip-on' : ''}`}
              onClick={() => void patchState((s) => { s.levels = on ? (s.levels.length > 1 ? s.levels.filter((x) => x !== l) : s.levels) : ORD_LEVELS.filter((x) => x === l || s.levels.includes(x)) })}>{l}</button>
          })}
        </div>
        <fieldset className="ord-langs">
          <legend>Word card shows</legend>
          {([0, 1] as const).map((slot) => (
            <label key={slot}>
              <span className="small muted">{slot === 0 ? 'First language' : 'Second language'}</span>
              <select value={langs[slot]} onChange={(e) => chooseLang(slot, e.target.value as Lang)}>
                {POPUP_LANGS.map((l) => <option key={l} value={l}>{langName(l)}</option>)}
              </select>
            </label>
          ))}
        </fieldset>
        <div className="row">
          <button type="button" className="primary" disabled={busy} onClick={() => void generate()}>{busy ? 'Writing…' : 'Ny text →'}</button>
          {busy && <button type="button" onClick={() => ctl.current?.abort()}>Stop</button>}
          {error && <span role="alert" className="err">{error}</span>}
        </div>
        {busy && <p className="muted small" role="status">Claude is choosing a topic and weaving in your words… usually 20–60 s.</p>}
      </div>

      <article className="story ord-story" aria-live="polite">
        {!current ? (
          <>
            <h3>Din första text väntar</h3>
            <p className="muted">Choose a text type and level, then press “Ny text”. Every text uses words you have practised least; tap a word to see it in {langName(langs[0])} and {langName(langs[1])}.</p>
          </>
        ) : (
          <>
            <p className="muted small">{meta} · {current.paragraphs.join(' ').split(/\s+/).filter(Boolean).length} ord</p>
            <h3 lang="sv"><Tokens text={current.title} story={current} targets={targets} onPick={pick} picked={picked?.k} /></h3>
            {current.titleEn && <p className="muted">{current.titleEn}</p>}
            {current.paragraphs.map((p, i) => (
              <p key={i} className="story-para" lang="sv"><Tokens text={p} story={current} targets={targets} onPick={pick} picked={picked?.k} /></p>
            ))}
            <div className="row">
              <SpeakButton text={[current.title, ...current.paragraphs].join('. ')} lang="sv" label="Listen" rate={settings.speechRate} />
              <button type="button" aria-pressed={current.starred} onClick={() => void toggleStar(current)}>{current.starred ? '★ Sparad' : '☆ Spara'}</button>
              <span className="muted small">{glossBusy ? 'Loading word meanings… you can already tap words.' : 'Highlighted words come from your list. Tap any word.'}</span>
            </div>
            {note && <p role="status" className="err small">{note}</p>}
          </>
        )}
      </article>

      {current && picked && (
        <WordCardView key={picked.k} story={current} word={picked.word} k={picked.k} langs={langs} index={index} bankFallback={bank.length > 0}
          settings={settings} cards={cards} saveCards={saveCards} glossBusy={glossBusy}
          onLookup={(lang) => loadGlossFor(current, picked.word, lang)} onClose={() => setPicked(null)} />
      )}

      {current && current.en.length > 0 && (
        <article className="story ord-trans">
          <div className="row"><strong>English translation</strong>
            <button type="button" className="chip" onClick={() => setShowEn(!showEn)}>{showEn ? 'Hide' : 'Show'}</button></div>
          {showEn ? current.en.map((p, i) => <p key={i} className="muted">{p}</p>) : <p className="muted small">Hidden. Read the Swedish first, then check yourself.</p>}
        </article>
      )}

      {current && (
        <div className="ord-extras">
          <section className="panel"><h4>Words from your list in this text</h4>
            <div className="tag-row">{current.used.length ? current.used.map((u) => <span key={u} className="badge subtle">{u}</span>) : '—'}</div></section>
          <section className="panel"><h4>Grammar in this text</h4>
            <ul className="ord-gram">{current.grammar.map((g, i) => <li key={i}><q lang="sv">{g.example}</q> — {g.note}</li>)}</ul></section>
        </div>
      )}

      <section className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h4>Mina texter ({stories.length})</h4>
          <div className="tag-row">
            <button type="button" aria-pressed={filter === 'all'} className={`chip ${filter === 'all' ? 'chip-on' : ''}`} onClick={() => setFilter('all')}>Alla</button>
            <button type="button" aria-pressed={filter === 'starred'} className={`chip ${filter === 'starred' ? 'chip-on' : ''}`} onClick={() => setFilter('starred')}>★ Sparade ({stories.filter((s) => s.starred).length})</button>
          </div>
        </div>
        {shown.length === 0 ? <p className="muted small">{filter === 'starred' ? 'No saved texts yet. Press ☆ Spara on a text.' : 'Your texts will appear here after you create the first one.'}</p> : (
          <ul className="reading-list">
            {shown.map((s) => (
              <li key={s.id} className={s.id === currentId ? 'is-current' : undefined}>
                <button type="button" className="reading-item" onClick={() => { setCurrentId(s.id); setPicked(null) }}>
                  <strong lang="sv">{s.title || 'Utan titel'}</strong>
                  <span className="muted small">{[new Date(s.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), ORD_MODES.find((m) => m.id === s.mode)?.label, s.level, s.titleEn].filter(Boolean).join(' · ')}</span>
                </button>
                <button type="button" aria-label={s.starred ? 'Remove from saved' : 'Save'} onClick={() => void toggleStar(s)}>{s.starred ? '★' : '☆'}</button>
                <button type="button" aria-label="Delete text" onClick={() => { if (window.confirm('Delete this text?')) void remove(s) }}>🗑</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="panel">
        <summary>Word list ({words.length} words)</summary>
        <p className="small muted">Use your own list: a CSV with Swedish in a column named “Swedish”/“Svenska” (or the first column), optionally English, German and Level.</p>
        <div className="row">
          <input type="file" accept=".csv,.tsv,.txt" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} aria-label="Upload a word list" />
          {custom && <button type="button" onClick={() => onToggleCustom(!useCustom)}>{useCustom ? 'Back to the word bank' : `Use my list (${custom.length})`}</button>}
          {custom && <button type="button" onClick={() => { onCustom(null) }}>Remove my list</button>}
        </div>
      </details>
    </div>
  )

  async function loadGlossFor(story: OrdStory, word: string, lang: Lang) {
    const context = story.paragraphs.find((p) => key(p).includes(key(word))) ?? story.title
    try {
      const a = await callOrd<{ glossary: Record<string, OrdGloss> }>({ action: 'gloss', text: context, forms: [key(word)], langs: [lang] })
      const fresh = await db.ordStories.get(story.id)
      if (!fresh) return
      mergeGlossary(fresh.glossary, a.glossary)
      fresh.updatedAt = Date.now()
      await db.ordStories.put(fresh)
    } catch (e) { setNote(aiErrorText(e, 'Word meanings')) }
  }
}

function Tokens({ text, story, targets, onPick, picked }: { text: string; story: OrdStory; targets: Set<string>; onPick: (w: string) => void; picked?: string }) {
  return (
    <>
      {text.split(TOKEN_RE).map((part, i) => {
        if (!part) return null
        if (!/^\p{L}/u.test(part)) return <span key={i}>{part}</span>
        const k = key(part)
        const base = story.glossary[k]?.base
        const hit = targets.has(k) || (base ? targets.has(key(base)) : false)
        return <button key={i} type="button" className={`story-word ord-word${hit ? ' is-target' : ''}${picked === k ? ' is-picked' : ''}`} onClick={() => onPick(part)}>{part}</button>
      })}
    </>
  )
}

function WordCardView({ story, word, k, langs, index, bankFallback, settings, cards, saveCards, glossBusy, onLookup, onClose }: {
  story: OrdStory; word: string; k: string; langs: [Lang, Lang]; index: VocabIndex; bankFallback: boolean; settings: Settings
  cards: OrdCard[]; saveCards: (c: OrdCard[]) => Promise<void>; glossBusy: boolean; onLookup: (l: Lang) => Promise<void>; onClose: () => void
}) {
  const g = story.glossary[k]
  const hits = bankFallback ? lookupWord(index, g?.base ?? word) ?? lookupWord(index, word) : null
  const entry = hits?.[0] ?? null
  const [asked, setAsked] = useState<Lang[]>([])
  const [msg, setMsg] = useState('')
  const [adding, setAdding] = useState(false)
  const meaning = (l: Lang): string | undefined => g?.m?.[l] ?? (l === 'en' ? entry?.en : l === 'de' ? entry?.de : l === 'sv' ? entry?.sv : undefined) ?? undefined

  // A language the text's glossary lacks (and the bank cannot supply) is fetched for this one word.
  useEffect(() => {
    if (glossBusy) return
    for (const l of langs) {
      if (!meaning(l) && !asked.includes(l)) { setAsked((a) => [...a, l]); void onLookup(l) }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glossBusy, langs, g])

  const inDeck = entry ? cards.some((c) => c.id === wordKey(entry) && !c.deletedAt) : cards.some((c) => c.id === key(g?.base ?? word) && !c.deletedAt)

  async function addCard() {
    const sv = entry?.sv ?? g?.base ?? word
    await saveCards([newCard({ sv, en: meaning('en') ?? entry?.en, de: meaning('de') ?? entry?.de, forms: (entry?.f ?? []).join(' · '), lvl: entry?.l }, contextFor(story, formsOf(sv).concat(k)), story.id)])
  }
  async function addMine() {
    setAdding(true); setMsg('')
    try {
      const r = await addRelatedWord({ lemma: g?.base || (entry ? entry.sv.replace(/\(.*?\)/g, '').split('/')[0].replace(/^(en|ett|att)\s+/i, '').trim() : key(word)), sourceLang: 'sv', category: 'daily', settings })
      setMsg(r.status === 'duplicate' ? 'Already in your words.' : r.status === 'queued' ? 'Saved. It will fill in when you are back online.' : 'Added to your words.')
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)) } finally { setAdding(false) }
  }

  return (
    <div className="story-lookup reading-lookup ord-card" role="dialog" aria-label={`Meaning of ${word}`}>
      <div className="row"><strong lang="sv" className="ord-hw">{word}</strong>
        <SpeakButton text={word} lang="sv" rate={settings.speechRate} />
        {entry && <span className="badge">{entry.l === 'X' ? 'own list' : entry.l}</span>}
        <button type="button" className="link" onClick={onClose} aria-label="Close">×</button></div>
      {(g?.base && key(g.base) !== k) || g?.pos || g?.form ? <span className="muted small">{[g?.base && key(g.base) !== k ? g.base : null, g?.pos, g?.form].filter(Boolean).join(' · ')}</span> : null}
      <dl className="ord-meanings">
        {langs.map((l) => (
          <div key={l}><dt>{LANGUAGES[l].native}</dt>
            <dd lang={l} dir={LANGUAGES[l].rtl ? 'rtl' : undefined}>{meaning(l) ?? (glossBusy || asked.includes(l) ? 'Looking it up…' : '—')}</dd></div>
        ))}
      </dl>
      {entry && <span className="small"><b>In your list: </b><span lang="sv">{entry.sv}</span>{entry.f && entry.f.length > 1 && <span className="muted"> · {entry.f.join(' · ')}</span>}</span>}
      <div className="row">
        <button type="button" className="chip" disabled={inDeck} onClick={() => void addCard()}>{inDeck ? '✓ In your cards' : '+ Kort'}</button>
        <button type="button" className="chip" disabled={adding} onClick={() => void addMine()}>{adding ? 'adding…' : '+ add to my words'}</button>
      </div>
      {msg && <span className="small" role="status">{msg}</span>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Kort
// ---------------------------------------------------------------------------

function Deck({ state, cards, patchState, saveCards, settings, goRead, goProgress }: {
  state: OrdState; cards: OrdCard[]; patchState: PatchFn; saveCards: (c: OrdCard[]) => Promise<void>; settings: Settings; goRead: () => void; goProgress: () => void
}) {
  const [queue, setQueue] = useState<string[]>([])
  const [showing, setShowing] = useState(false)
  const [done, setDone] = useState(0)
  const built = useRef(false)
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards])

  useEffect(() => { if (!built.current && cards.length) { built.current = true; setQueue(buildQueue(cards, state)) } }, [cards, state])

  const live = cards.filter((c) => !c.deletedAt)
  const card = queue.length ? byId.get(queue[0]) : undefined
  const cnt = useMemo(() => {
    const cs = queue.map((k) => byId.get(k)).filter((c): c is OrdCard => !!c)
    return { nw: cs.filter((c) => c.reps === 0).length, again: cs.filter((c) => c.reps > 0 && c.ivl < 1).length, rev: cs.filter((c) => c.reps > 0 && c.ivl >= 1).length }
  }, [queue, byId])

  async function grade(g: 1 | 2 | 3 | 4) {
    if (!card) return
    const next = normaliseState(state)
    const updated = applyGrade(card, g, next)
    await saveCards([updated])
    await patchState((s) => { s.days = next.days })
    setQueue((q) => {
      const rest = q.slice(1)
      if (g === 1) rest.splice(Math.min(3, rest.length), 0, card.id)
      return rest
    })
    setDone((d) => d + 1); setShowing(false)
  }

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement)?.closest('input, select, textarea')) return
      if ((ev.key === ' ' || ev.key === 'Enter') && !showing && card) { ev.preventDefault(); setShowing(true) }
      else if (showing && ['1', '2', '3', '4'].includes(ev.key)) { ev.preventDefault(); void grade(Number(ev.key) as 1 | 2 | 3 | 4) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const learned = live.filter((c) => status(c) === 'mature').length
  const enFirst = state.cardDir === 'en'
  const blank = (c: OrdCard, hide: boolean) => {
    if (!c.ctx) return null
    const forms = formsOf(c.sv)
    return <p className="ord-ctx" lang="sv">{c.ctx.split(TOKEN_RE).map((part, i) => {
      const k = key(part)
      const hit = part && /^\p{L}/u.test(part) && forms.some((f) => k === f || (f.length > 3 && k.startsWith(f.slice(0, Math.max(4, f.length - 2)))))
      return hit ? <mark key={i}>{hide ? '_____' : part}</mark> : <span key={i}>{part}</span>
    })}</p>
  }

  return (
    <div className="ord-deck">
      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="small muted">{live.length ? `${live.length} cards in your deck · ${learned} learned` : 'Your deck is empty'}</span>
          <div className="row">
            <label className="small">Direction <select value={state.cardDir} onChange={(e) => void patchState((s) => { s.cardDir = e.target.value as 'sv' | 'en' })}>
              <option value="sv">Svenska → English</option><option value="en">English → Svenska</option></select></label>
            <label className="small">New/day <select value={state.newPerDay} onChange={(e) => { void patchState((s) => { s.newPerDay = Number(e.target.value) }).then(() => setQueue(buildQueue(cards, { ...state, newPerDay: Number(e.target.value) }))) }}>
              {[10, 20, 30, 50].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          </div>
        </div>
        <p className="small ord-counts"><b>{cnt.nw}</b> new · <b>{cnt.again}</b> learning · <b>{cnt.rev}</b> to review</p>
      </div>

      <div className="panel ord-flash">
        {!live.length ? (
          <div className="ord-done"><h3>Inga kort än</h3><p className="muted">Cards are made automatically from the list words in every text you read. You can also tap a word and press “+ Kort”.</p>
            <button type="button" className="primary" onClick={goRead}>Read a text →</button></div>
        ) : !card ? (
          <div className="ord-done"><h3>{done ? 'Bra jobbat!' : 'Allt klart för idag'}</h3>
            <p className="muted">{done ? `You reviewed ${done} cards. ` : ''}{(() => { const n = live.filter((c) => c.reps > 0).sort((a, b) => a.due - b.due)[0]; return n ? `Next card is due ${new Date(n.due).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}.` : '' })()}</p>
            {live.some((c) => c.reps === 0) && <button type="button" onClick={() => { const n = state.newPerDay + 10; void patchState((s) => { s.newPerDay = n }).then(() => setQueue(buildQueue(cards, { ...state, newPerDay: n }))) }}>Learn 10 more new words ({live.filter((c) => c.reps === 0).length} waiting)</button>}
            <button type="button" onClick={goProgress}>See your progress</button></div>
        ) : (
          <>
            <p className="muted small ord-meta">{[status(card) === 'new' ? 'NY' : status(card) === 'learn' ? 'LÄR DIG' : 'REPETITION', card.lvl].filter(Boolean).join(' · ')}</p>
            {!enFirst ? <><div className="ord-front" lang="sv">{card.sv}</div>{blank(card, false)}</>
              : <><div className="ord-front">{card.en || '—'}</div>{card.de && <p className="muted small">DE: {card.de}</p>}{blank(card, true)}</>}
            {!showing ? <button type="button" className="primary" autoFocus onClick={() => setShowing(true)}>Visa svar</button> : (
              <>
                <hr />
                {enFirst && <><div className="ord-front" lang="sv">{card.sv}</div>{blank(card, false)}</>}
                <dl className="ord-meanings">
                  {!enFirst && <><div><dt>EN</dt><dd>{card.en || '—'}</dd></div><div><dt>DE</dt><dd>{card.de || '—'}</dd></div></>}
                  {card.forms && <div><dt>FORMS</dt><dd lang="sv">{card.forms}</dd></div>}
                </dl>
                <SpeakButton text={card.sv.split('/')[0]} lang="sv" rate={settings.speechRate} />
                <div className="ord-grades">
                  {([['Igen', 1], ['Svårt', 2], ['Bra', 3], ['Lätt', 4]] as [string, 1 | 2 | 3 | 4][]).map(([lab, n]) => (
                    <button key={n} type="button" className={`g${n}`} onClick={() => void grade(n)}>{lab}<small>{fmtIvl(schedule(card, n, Date.now()))}</small></button>
                  ))}
                </div>
                <p className="muted small">Keys: 1 Igen · 2 Svårt · 3 Bra · 4 Lätt</p>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Framsteg
// ---------------------------------------------------------------------------

function Progress({ state, cards, words }: { state: OrdState; cards: OrdCard[]; words: VocabEntry[] }) {
  const sum = summarise(cards, state)
  const fore = forecast(cards)
  const maxF = Math.max(1, ...fore)
  const hist = Array.from({ length: 14 }, (_, i) => { const t = Date.now() - (13 - i) * 864e5; return { t, v: state.days[dayKey(t)] ?? { n: 0, again: 0 } } })
  const maxN = Math.max(1, ...hist.map((h) => h.v.n))
  const tot = hist.reduce((a, h) => a + h.v.n, 0), forg = hist.reduce((a, h) => a + h.v.again, 0)
  const parts: [keyof typeof sum.byStatus, string][] = [['new', 'Not studied yet'], ['learn', 'Learning (<7 d)'], ['young', 'Getting there (7–20 d)'], ['mature', 'Learned (21+ d)']]
  const wd = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: 'narrow' })
  const byLvl = (l: string) => {
    const total = words.filter((w) => w.l === l).length
    const mine = cards.filter((c) => !c.deletedAt && c.lvl === l)
    return { total, deck: mine.length, learned: mine.filter((c) => status(c) === 'mature').length }
  }
  return (
    <div className="ord-progress">
      <div className="ord-tiles">
        <div className="tile-stat"><b>{sum.streak}</b><span>{sum.streak === 1 ? 'day in a row' : 'days in a row'}</span></div>
        <div className="tile-stat"><b>{sum.today}</b><span>cards reviewed today</span></div>
        <div className="tile-stat"><b>{sum.remembered7 === null ? '—' : sum.remembered7 + '%'}</b><span>remembered (last 7 days)</span></div>
        <div className="tile-stat"><b>{sum.byStatus.mature}</b><span>words learned of {sum.total} in deck</span></div>
      </div>
      <section className="panel"><h4>Your deck</h4>
        <div className="ord-stack" role="img" aria-label={parts.map(([s, l]) => `${l}: ${sum.byStatus[s]}`).join(', ')}>
          {parts.map(([s]) => sum.total && sum.byStatus[s] ? <i key={s} className={`st-${s}`} style={{ width: `${(sum.byStatus[s] / sum.total) * 100}%` }} /> : null)}
        </div>
        <ul className="ord-legend">{parts.map(([s, l]) => <li key={s}><i className={`st-${s}`} />{l}: {sum.byStatus[s]}</li>)}</ul>
        <p className="muted small">“Learned” means a card now waits 21+ days before coming back.</p></section>
      <div className="ord-two">
        <section className="panel"><h4>Last 14 days</h4>
          <div className="ord-chart">{hist.map((h, i) => <div key={i} className="col" title={`${new Date(h.t).toLocaleDateString()}: ${h.v.n} reviews, ${h.v.again} forgotten`}>
            {h.v.n > 0 && <s>{h.v.n}</s>}<i className="ok" style={{ height: `${((h.v.n - h.v.again) / maxN) * 85}%` }} /><i className="bad" style={{ height: `${(h.v.again / maxN) * 85}%` }} /><em>{wd(h.t)}</em></div>)}</div>
          <p className="muted small">{tot ? `${tot} reviews · green = remembered, red = “Igen” (${Math.round((forg / tot) * 100)}% forgotten)` : 'No reviews yet. Your answers will show up here.'}</p></section>
        <section className="panel"><h4>Due in the next 7 days</h4>
          <div className="ord-chart">{fore.map((n, i) => <div key={i} className="col">{n > 0 && <s>{n}</s>}<i className="due" style={{ height: `${(n / maxF) * 85}%` }} /><em>{wd(Date.now() + i * 864e5)}</em></div>)}</div>
          <p className="muted small">{sum.byStatus.new} new cards waiting · {state.newPerDay} new per day</p></section>
      </div>
      <section className="panel"><h4>By level (word bank)</h4>
        {(['A1', 'A2', 'B1', 'B2'] as const).map((l) => { const v = byLvl(l); if (!v.total) return null
          return <div key={l} className="ord-lvl"><b>{l}</b><div className="ord-stack"><i className="st-mature" style={{ width: `${(v.learned / v.total) * 100}%` }} /><i className="st-young" style={{ width: `${((v.deck - v.learned) / v.total) * 100}%` }} /></div>
            <span className="muted small">{v.learned} learned · {v.deck} in deck · {v.total} words</span></div> })}</section>
      <section className="panel"><h4>Hardest words</h4>
        {hardest(cards).length === 0 ? <p className="muted small">Words you often answer “Igen” will be listed here.</p> : (
          <ul className="ord-hard">{hardest(cards).map((c) => <li key={c.id}><b lang="sv">{c.sv}</b><span className="muted small">{c.en} · forgotten {c.lapses}×</span></li>)}</ul>)}</section>
    </div>
  )
}

export { DEFAULT_STATE }
