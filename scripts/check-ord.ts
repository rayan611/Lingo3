import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import 'fake-indexeddb/auto'
import {
  DAY, applyGrade, buildQueue, contextFor, dayKey, forecast, key, mergeGlossary, missingLangs, newCard, normaliseState,
  parseCustomRows, pickWords, schedule, status, summarise, POPUP_LANGS, type OrdCard,
} from '../src/ord/ord.ts'
import { parseOrdInput, cleanGloss, cleanStory } from '../api/ord.ts'
import { LANGS } from '../src/db/langs.ts'
import { reconcileOrd, type OrdRow, type OrdTransport } from '../src/sync/ordSync.ts'
import { Lingo3DB } from '../src/db/db.ts'
import type { VocabEntry } from '../src/reading/library.ts'

const T0 = new Date(2026, 11, 1, 10).getTime()

// The word card can show every language the app has.
assert.deepEqual([...POPUP_LANGS], [...LANGS])
assert.ok(POPUP_LANGS.length >= 8)

// Word picking: least-practised first, limited to the chosen levels.
const bank: VocabEntry[] = JSON.parse(readFileSync('public/reading/vocab.json', 'utf8'))
const picked = pickWords(bank, {}, ['A1'], 18)
assert.equal(picked.length, 18)
assert.ok(picked.every((w) => w.l === 'A1'))
const counts: Record<string, number> = {}
for (const w of bank.filter((x) => x.l === 'A1')) counts[key(w.sv)] = 3
const keepFresh = bank.find((x) => x.l === 'A1')!
delete counts[key(keepFresh.sv)]
assert.equal(pickWords(bank, counts, ['A1'], 1)[0].sv, keepFresh.sv)

// Scheduling.
const c0 = newCard({ sv: 'hus', en: 'house', de: 'Haus' }, 'Ett hus.', 's1', T0)
assert.equal(status(c0), 'new')
const good = schedule(c0, 3, T0)
assert.equal(good.ivl, 2); assert.equal(good.reps, 1); assert.equal(good.due, T0 + 2 * DAY)
const easy = schedule(c0, 4, T0); assert.equal(easy.ivl, 4)
const again = schedule(good, 1, T0 + DAY)
assert.equal(again.lapses, 1); assert.ok(again.ease < good.ease); assert.equal(again.ivl, 0)
assert.equal(status({ ...good, ivl: 25 }), 'mature')

// Queue: due reviews first, a new card after every three, new/day cap counts today's new cards.
const st = normaliseState({ newPerDay: 2 })
const mk = (id: string, reps: number, due: number): OrdCard => ({ ...c0, id, sv: id, reps, due, ivl: reps ? 5 : 0, add: T0 })
const deck = [mk('a', 1, T0 - DAY), mk('b', 1, T0 - 2 * DAY), mk('c', 1, T0), mk('d', 1, T0 + 9 * DAY), mk('n1', 0, 0), mk('n2', 0, 0), mk('n3', 0, 0)]
assert.deepEqual(buildQueue(deck, st, T0), ['b', 'a', 'c', 'n1', 'n2'])
st.days[dayKey(T0)] = { n: 0, again: 0, hard: 0, good: 0, easy: 0, nw: 2 }
assert.deepEqual(buildQueue(deck, st, T0), ['b', 'a', 'c'])

// Grading writes the day log; summary reads it.
const st2 = normaliseState({})
const g = applyGrade(c0, 3, st2, T0)
assert.equal(g.reps, 1)
assert.equal(st2.days[dayKey(T0)].n, 1); assert.equal(st2.days[dayKey(T0)].nw, 1)
applyGrade(g, 1, st2, T0)
const sum = summarise([g], st2, T0)
assert.equal(sum.streak, 1); assert.equal(sum.today, 2); assert.equal(sum.remembered7, 50)
assert.equal(forecast([g], T0).length, 7)

// State: bad data falls back; the two word-card languages must be real languages.
assert.deepEqual(normaliseState({ popupLangs: ['fa', 'it'] }).popupLangs, ['fa', 'it'])
assert.deepEqual(normaliseState({ popupLangs: ['xx', 'it'] }).popupLangs, ['en', 'de'])
assert.equal(normaliseState('junk').mode, 'story')

// Glossary keeps earlier languages when a second language is added.
const gl: Record<string, never> = {} as never
mergeGlossary(gl, { Hunden: { base: 'hund', pos: 'noun', m: { en: 'the dog', de: 'der Hund' } } })
assert.deepEqual(missingLangs(gl['hunden'], ['en', 'fa']), ['fa'])
mergeGlossary(gl, { hunden: { m: { fa: 'سگ' } } })
assert.equal(gl['hunden'].m.en, 'the dog'); assert.equal(gl['hunden'].m.fa, 'سگ'); assert.equal(gl['hunden'].base, 'hund')

// Context sentence for a card.
assert.equal(contextFor({ title: 'Titel', paragraphs: ['Jag ser hunden. Den springer.'] }, ['hund', 'hunden']), 'Jag ser hunden.')

// Custom list parsing.
const list = parseCustomRows([['Svenska', 'English', 'Level'], ['bil', 'car', 'a1'], ['Bil', 'dup', ''], ['båt', 'boat', 'zz']])
assert.equal(list.length, 2); assert.equal(list[0].l, 'A1'); assert.equal(list[1].l, 'X')

// The endpoint's input and output checks.
const ok = parseOrdInput({ action: 'story', mode: 'story', levels: ['A2'], langs: ['en', 'fa'], words: Array.from({ length: 6 }, (_, i) => ({ sv: 'ord' + i, en: 'w' })) })
assert.equal(ok.ok, true)
assert.equal(parseOrdInput({ action: 'story', mode: 'story', levels: ['A2'], langs: ['en', 'xx'], words: [] }).ok, false)
assert.equal(parseOrdInput({ action: 'story', mode: 'nope', levels: ['A2'], langs: ['en'], words: [] }).ok, false)
assert.equal(parseOrdInput({ action: 'gloss', text: 'Hej', forms: ['hej'], langs: ['de', 'ru'] }).ok, true)
assert.equal(parseOrdInput({ action: 'gloss', text: '', forms: [], langs: ['de'] }).ok, false)
assert.equal(parseOrdInput({ action: 'gloss', text: 'Hej', forms: ['hej'], langs: ['de', 'ru', 'en'] }).ok, false)
assert.equal(cleanStory({ title: 'T', paragraphs: [] }), null)
const cg = cleanGloss({ items: [{ form: 'Hej', base: 'hej', meanings: [{ lang: 'de', text: 'hallo' }, { lang: 'zz', text: 'x' }] }] }, ['de']) as { glossary: Record<string, { m: Record<string, string> }> }
assert.deepEqual(cg.glossary['hej'].m, { de: 'hallo' })

// Sync: local changes go up once, remote newer rows replace older local ones, older ones do not.
const database = new Lingo3DB('check-ord')
await database.open()
const pushed: OrdRow[] = []
let remote: OrdRow[] = []
const transport: OrdTransport = {
  async pull(cursor) { const rows = remote; remote = []; return { rows, cursor: cursor + '+' } },
  async push(rows) { pushed.push(...rows) },
}
await database.ordCards.put({ ...c0, updatedAt: 1000 })
let r = await reconcileOrd(database, transport)
assert.equal(r.pushed, 1); assert.equal(pushed.length, 1)
r = await reconcileOrd(database, transport)
assert.equal(r.pushed, 0, 'unchanged rows are not pushed again')
remote = [{ kind: 'card', id: c0.id, updatedAt: 5000, payload: { ...c0, ivl: 9, updatedAt: 5000 } }]
r = await reconcileOrd(database, transport)
assert.equal(r.pulled, 1); assert.equal((await database.ordCards.get(c0.id))!.ivl, 9)
remote = [{ kind: 'card', id: c0.id, updatedAt: 2000, payload: { ...c0, ivl: 1, updatedAt: 2000 } }]
r = await reconcileOrd(database, transport)
assert.equal(r.pulled, 0); assert.equal((await database.ordCards.get(c0.id))!.ivl, 9, 'older remote row loses')
database.close()

console.log('ord checks passed')
