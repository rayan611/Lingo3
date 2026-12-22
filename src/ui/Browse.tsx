import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { reExpand } from '../ai/expand'
import { aiErrorText } from '../ai/unavailable'
import { isIncomplete } from '../lib/morphology'
import {
  PARTS_OF_SPEECH,
  activeTargets,
  collectionOf,
  type Settings,
  LANG_NAMES, type Lang,
} from '../db/types'
import { collectionCounts, listCollections } from '../db/collections'
import { leechCounts, matchesTopic, LEECH_LAPSES } from '../fsrs/queue'
import { WordCard } from './WordCard'
import { WordLists } from './WordLists'

export function Browse({ settings,initialLang }: Props) {
  const [browseLang,setBrowseLang]=useState<Lang|'all'>(initialLang??'all')
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState<string>('all')
  /**
   * Filter by part of speech.
   *
   * `pos` has been on every concept since v1 and was shown as a badge and
   * nothing else — there was no way to ask for all your prepositions, which
   * is exactly how prepositions and adverbs are best drilled. The data was
   * already there; only the control was missing.
   */
  const [pos, setPos] = useState<string>('all')
  /**
   * Which lists' words are shown. `null` is every list, set aside or not; a
   * set is the lists ticked in the chip row above the words. More than one
   * can be on at once — "Work and University, but not the A1 pack" is a
   * question a single menu could not ask.
   */
  const [lists, setLists] = useState<Set<string> | null>(null)
  const [troubleOnly, setTroubleOnly] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /**
   * Which words came back from the model with something missing — a Swedish or
   * German noun with no gender, or no entries at all. A wrong or absent
   * der/die/das is the single most expensive error this app can make, because
   * the scheduler will then drill it for months. `redo` already existed to fix
   * them; nothing told you which ones to fix.
   */
  const flagged = useLiveQuery(async () => {
    const entries = await db.entries.toArray()
    const studied = new Set(activeTargets(settings))
    const seen = new Set<string>()
    const bad = new Set<string>()
    for (const e of entries) {
      seen.add(e.conceptId)
      // Only flag a missing gender in a language you are actually studying.
      // The row is hidden while the language is paused, so a warning about it
      // would point at something you cannot see or fix from here.
      if (studied.has(e.lang) && isIncomplete(e)) {
        bad.add(e.conceptId)
      }
    }
    return { bad, seen }
  }, [settings.targetLangs, settings.activeLangs], {
    bad: new Set<string>(),
    seen: new Set<string>(),
  })

  /**
   * Words you keep forgetting. FSRS reschedules a lapse but has no opinion
   * about a card failed over and over, so without this a handful of bad words
   * quietly dominate every session forever.
   */
  const leeches = useLiveQuery(() => leechCounts(), [], new Map<string, number>())

  /** Concepts whose cards are all suspended, so the button can say "resume". */
  const paused = useLiveQuery(
    async () => {
      const cards = await db.cards.toArray()
      const byConcept = new Map<string, { total: number; off: number }>()
      for (const c of cards) {
        const row = byConcept.get(c.conceptId) ?? { total: 0, off: 0 }
        row.total++
        if (c.suspended) row.off++
        byConcept.set(c.conceptId, row)
      }
      const out = new Set<string>()
      for (const [id, row] of byConcept) {
        if (row.total > 0 && row.total === row.off) out.add(id)
      }
      return out
    },
    [],
    new Set<string>(),
  )

  /** Every list, for the chip row that filters the words below. */
  const collections = useLiveQuery(() => listCollections(), [], [])
  const listCounts = useLiveQuery(() => collectionCounts(), [], new Map<string, number>())

  function toggleList(id: string) {
    setLists((current) => {
      const next = new Set(current ?? [])
      if (next.has(id)) next.delete(id)
      else next.add(id)
      // Nothing ticked reads as "show me everything", not as an empty screen.
      return next.size === 0 ? null : next
    })
  }

  const concepts = useLiveQuery(async () => {
    const all = await db.concepts.orderBy('createdAt').reverse().toArray()
    const q = query.trim().toLocaleLowerCase()
    const languageConcepts=browseLang==='all'?null:new Set((await db.entries.where('lang').equals(browseLang).toArray()).map(e=>e.conceptId))
    return all.filter((c) => {
      if (c.deletedAt) return false
      if(languageConcepts&&!languageConcepts.has(c.id))return false
      if (lists && !lists.has(collectionOf(c))) return false
      if (!matchesTopic(c, topic)) return false
      if (pos !== 'all' && c.pos !== pos) return false
      if (troubleOnly && !leeches.has(c.id)) return false
      if (!q) return true
      return c.lemma.toLocaleLowerCase().includes(q)
    })
  }, [query, topic, pos, lists, troubleOnly, leeches,browseLang], [])

  /** Every topic in use, from tags and from the old single category field. */
  const topics = useLiveQuery(
    async () => {
      const all = await db.concepts.toArray()
      const set = new Set<string>()
      for (const c of all) {
        if (c.deletedAt) continue
        if (c.category) set.add(c.category)
        for (const t of c.tags ?? []) set.add(t)
      }
      return [...set].sort()
    },
    [],
    [],
  )

  async function handleReExpand(id: string) {
    setBusy(true)
    try {
      await reExpand(id, settings)
    } catch (err) {
      alert(aiErrorText(err, 'Re-expanding'))
    } finally {
      setBusy(false)
    }
  }

  /**
   * Suspending keeps every row and every bit of FSRS state; it only stops the
   * word entering the queue. That is what you want for a word you keep
   * failing — pause it, fix the example, bring it back — and it is also how
   * delete works underneath, for the same replication reason.
   */
  async function handleSuspend(id: string) {
    const cards = await db.cards.where('conceptId').equals(id).toArray()
    if (cards.length === 0) return
    const now = Date.now()
    const anyActive = cards.some((c) => !c.suspended)
    await db.cards.bulkPut(
      cards.map((c) => ({ ...c, suspended: anyActive, updatedAt: now })),
    )
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this word and its review history?')) return
    const now = Date.now()

    // Soft delete throughout. Removing the card rows locally while they live
    // on the server meant the next full resync quietly put them back, because
    // a row that is absent locally always looks older than the remote one.
    // Suspending them instead takes them out of the queue and replicates.
    const concept = await db.concepts.get(id)
    if (concept) {
      await db.concepts.put({ ...concept, deletedAt: now, updatedAt: now })
    }
    const cards = await db.cards.where('conceptId').equals(id).toArray()
    if (cards.length) {
      await db.cards.bulkPut(
        cards.map((c) => ({ ...c, suspended: true, updatedAt: now })),
      )
    }
    if (selected === id) setSelected(null)
  }

  return (
    <div className="stack">
      {/* Above the words themselves: which list you are looking at is the
          first question on this screen, and the answer to it changes what
          the list below contains. */}
      <WordLists settings={settings} />

      <div className="panel">
        <h2>My Word List</h2><label>Language context<select value={browseLang} onChange={e=>setBrowseLang(e.target.value as Lang|'all')}><option value="all">All languages</option>{[...new Set([...activeTargets(settings),...(initialLang?[initialLang]:[])])].map(l=><option key={l} value={l}>{LANG_NAMES[l]}</option>)}</select></label>
        {/* Which lists to show, as a row of chips rather than a menu: the
            words below used to carry their list's name on every row, which
            pushed redo/pause/delete out of line. The name now lives here,
            once, and on the word's own card when it is opened. Only once
            there is a second list — until then the row answers nothing. */}
        {collections.length > 1 && (
          <div className="list-filter" role="group" aria-label="Show words from">
            <button
              type="button"
              className={`chip${lists === null ? ' chip-on' : ''}`}
              aria-pressed={lists === null}
              onClick={() => setLists(null)}
            >
              All lists
            </button>
            {collections.map((c) => {
              const on = lists?.has(c.id) ?? false
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`chip${on ? ' chip-on' : ''}${c.active ? '' : ' is-off'}`}
                  aria-pressed={on}
                  onClick={() => toggleList(c.id)}
                  title={c.active ? undefined : 'Set aside — not in review'}
                >
                  {c.name}
                  <span className="chip-num">{listCounts.get(c.id) ?? 0}</span>
                </button>
              )
            })}
          </div>
        )}
        <div className="row browse-filters">
          <input
            className="field-grow"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search your words"
          />
          <select value={topic} aria-label="Topic" onChange={(e) => setTopic(e.target.value)}>
            <option value="all">All topics</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={pos}
            onChange={(e) => setPos(e.target.value)}
            aria-label="Part of speech"
          >
            <option value="all">Any kind</option>
            {PARTS_OF_SPEECH.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <p className="muted small">{concepts.length} words</p>
          {leeches.size > 0 && (
            <button
              className={`chip ${troubleOnly ? 'chip-on' : ''}`}
              onClick={() => setTroubleOnly((v) => !v)}
              title={`Words failed ${LEECH_LAPSES} times or more`}
            >
              {troubleOnly ? '✓ ' : ''}
              {leeches.size} giving you trouble
            </button>
          )}
        </div>

        <ul className="word-list">
          {concepts.map((c) => (
            <li key={c.id} className={selected === c.id ? 'active' : ''}>
              <button className="word-list-item" onClick={() => setSelected(c.id)}>
                <span className="word-list-lemma" title={c.lemma}>{c.lemma}</span>
                <span className="badge subtle">{c.pos}</span>
                {!flagged.seen.has(c.id) ? (
                  <span className="badge flag" title="No translations yet">
                    not expanded
                  </span>
                ) : leeches.has(c.id) ? (
                  <span
                    className="badge flag"
                    title={`Forgotten ${leeches.get(c.id)} times — rewrite the example, or pause it`}
                  >
                    trouble ×{leeches.get(c.id)}
                  </span>
                ) : flagged.bad.has(c.id) ? (
                  <span
                    className="badge flag"
                    title="A noun came back without its gender — press redo"
                  >
                    check gender
                  </span>
                ) : null}
              </button>
              <div className="word-list-actions">
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => void handleReExpand(c.id)}
                  title="Ask the model again — your review schedule is kept"
                >
                  redo
                </button>
                <button
                  className="link"
                  onClick={() => void handleSuspend(c.id)}
                  title="Take it out of the queue but keep its history"
                >
                  {paused.has(c.id) ? 'resume' : 'pause'}
                </button>
                <button className="link danger" onClick={() => void handleDelete(c.id)}>
                  delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {selected && <WordCard conceptId={selected} settings={settings} />}
    </div>
  )
}

interface Props {
  initialLang?:Lang
  settings: Settings
}
