// Daily practice (Academy): pure logic, plan building and the /api/practice input/output guards.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  weeklyTrend,
  addNote,
  daysAway,
  levelFromAssess,
  lightStart,
  modeKinds,
  addDays,
  addMistake,
  clozeFrom,
  dayKey,
  mergeWords,
  nextTopics,
  pickWords,
  PLAN,
  planKinds,
  review,
  rng,
  ROADMAP,
  sameAnswer,
  topicResult,
  variants,
  vary,
  weekly,
  wordKey,
  type PracticeWord,
  type Schedule,
  type Session
} from '../src/practice/model.ts'
import { buildSteps, dictationScore, followUpOf, vocabSteps } from '../src/practice/session.ts'
import { buildPrompt, cleanBuild, cleanGrade, gradePrompt, parsePracticeInput } from '../api/practice.ts'

let checks = 0
const ok = (cond: unknown, msg: string) => {
  assert.ok(cond, msg)
  checks++
}
const D = '2026-12-18'

// Days
ok(addDays(D, 1) === '2026-12-19' && addDays('2026-12-31', 1) === '2027-01-01' && addDays('2027-03-01', -1) === '2027-02-28', 'addDays crosses months and years')
ok(dayKey(new Date(2026, 0, 5)) === '2026-01-05', 'dayKey is local YYYY-MM-DD')

// 1, 3, 7, 14 days; wrong goes back to 1; right after 14 = known
let s: Schedule = { status: 'new', interval: 0, next: D }
const steps: number[] = []
for (let i = 0; i < 4; i++) {
  s = review(s, true, D)
  steps.push(s.interval)
}
ok(steps.join() === '1,3,7,14' && s.next === addDays(D, 14) && s.status === 'practising', 'intervals 1,3,7,14')
s = review(s, true, D)
ok(s.status === 'known' && s.next === addDays(D, 30), 'right after the 14-day step is known')
s = review(s, false, D)
ok(s.status === 'practising' && s.interval === 1 && s.next === addDays(D, 1), 'wrong resets to tomorrow')

// Answers
ok(variants('den / det / de (-en, -et)').includes('det'), 'variants split alternatives and drop brackets')
ok(sameAnswer('Ett hus', 'hus') && sameAnswer('hus.', 'ett hus') && sameAnswer('  ATT springa ', 'springa'), 'article and case are optional')
ok(!sameAnswer('', 'hus') && !sameAnswer('huset', 'hus'), 'empty or another form is wrong')
ok(wordKey('en bil') === 'bil' && wordKey('att äta') === 'äta', 'word key drops the article')
const gap = clozeFrom('Jag köpte en ny bil i går.', 'en bil')
ok(gap && gap.answer === 'bil' && gap.before === 'Jag köpte en ny ' && gap.after === ' i går.', 'cloze finds the word')
const gap2 = clozeFrom('Hon springer varje morgon.', 'springa')
ok(gap2 && gap2.answer === 'springer', 'cloze finds an inflected form by its stem')
ok(clozeFrom('Det regnar.', 'sol') === null, 'cloze is null when the word is absent')
ok(dictationScore('jag bor i Malmö', 'Jag bor i Malmö.') === 1 && dictationScore('jag bor', 'Jag bor i Malmö.') === 0.5, 'dictation share of words')

// Word list: one row per word, sources joined, saved schedule wins
const words = mergeWords({
  app: [
    { sv: 'en bil', meaning: 'car', lapses: 3, added: '2026-12-01' },
    { sv: 'hus', meaning: 'house', lapses: 0, added: '2026-12-01', seedId: 'lesson:42' },
    { sv: 'katt', meaning: 'cat', lapses: 0, added: '2026-12-01', seedId: 'pack:a2:1' }
  ],
  taps: [{ word: 'bilen', base: 'bil', meaning: 'car', count: 2, at: '2026-12-17T10:00:00Z' }, { word: 'springer', base: 'springa', meaning: 'run', count: 1, at: '2026-12-17T10:00:00Z' }],
  saved: [{ key: 'hus', sv: 'hus', meaning: 'house', sources: ['lesson'], errors: 1, lapses: 0, added: '2026-12-01', status: 'practising', interval: 3, next: '2026-12-17' }],
  bank: [{ sv: 'och', en: 'and', level: 'A1' }, { sv: 'dock', en: 'however', level: 'B2' }],
  level: 'A2',
  today: D,
  minimum: 6
})
const bil = words.find(w => w.key === 'bil')!
ok(bil && bil.sources.includes('mine') && bil.sources.includes('tap') && bil.sources.includes('mistake') && bil.lapses === 3, 'one row per word with every source')
ok(words.find(w => w.key === 'hus')!.interval === 3 && words.find(w => w.key === 'hus')!.sources.includes('mistake'), 'saved schedule wins; errors mark it hard')
ok(words.find(w => w.key === 'katt')!.sources.includes('level') && words.find(w => w.key === 'springa')!.sources[0] === 'tap', 'packs count as level words; taps add words')
ok(words.some(w => w.key === 'och') && !words.some(w => w.key === 'dock'), 'bank fills only at or below the level')
const picked = pickWords(words, 3, D, rng('x'))
ok(picked[0].key === 'hus', 'a due review comes first')
ok(!pickWords([{ ...bil, status: 'practising', interval: 7, next: addDays(D, 3) }], 1, D, rng('x')).length, 'a word not yet due is not picked')

// Journal
let journal = addMistake([], { type: 'preposition', wrong: 'jag bor på Malmö', right: 'jag bor i Malmö', rule: 'i + city' }, D)
ok(journal.isNew && journal.row.topic === 'preposition' && journal.row.next === addDays(D, 1), 'new mistake, due tomorrow, linked to its topic')
journal = addMistake(journal.list, { type: 'preposition', wrong: 'Jag bor på Malmö!', right: 'Jag bor i Malmö.', rule: '' }, '2026-12-20')
ok(!journal.isNew && journal.list.length === 1 && journal.row.count === 2 && journal.row.rule === 'i + city', 'a repeat raises the count, no new row')
let topic = { id: 'v2', status: 'todo' as const, goodDays: [] as string[] }
let t2 = topicResult(topic, true, D)
t2 = topicResult(t2, true, D)
ok(t2.goodDays.length === 1 && t2.status === 'practising', 'same day counts once')
t2 = topicResult(topicResult(t2, true, addDays(D, 1)), true, addDays(D, 2))
ok(t2.status === 'mastered', 'three days right = mastered')
ok(topicResult(t2, false, D).status === 'practising', 'a mistake brings it back')
const next = nextTopics([{ id: 'present', status: 'mastered', goodDays: [] }], journal.list, 'A1', '2026-12-25', 3)
ok(next[0] === 'preposition' && next[1] === 'v2' && !next.includes('present'), 'due mistakes first, then the roadmap, mastered skipped')
ok(!nextTopics([], [], 'A1', D, 20).some(id => ROADMAP.find(r => r.id === id)!.level === 'B1'), 'roadmap stays near the level')

// Plan
for (const m of [10, 20, 30] as const) {
  const kinds = planKinds(m, true, 30)
  ok(kinds.length === Object.values(PLAN[m]).reduce((a, b) => a + b, 0), `${m}-minute plan has every step`)
  const v = vary(kinds, rng('seed' + m))
  ok(v.length === kinds.length && v.every((k, i) => i < 2 || !(k === v[i - 1] && k === v[i - 2])), `${m}-minute plan never repeats a kind three times`)
}
const offline = planKinds(20, false, 30)
ok(!offline.some(k => k === 'fix' || k === 'translate' || k === 'read' || k === 'write'), 'no model: only word steps')
ok(planKinds(10, true, 2).filter(k => k === 'recall' || k === 'choice').length < PLAN[10].recall + PLAN[10].choice, 'few words: word steps traded for grammar')

// Steps from material
const pool: PracticeWord[] = ['hus', 'bil', 'katt', 'hund', 'stol'].map(sv => ({ key: sv, sv, meaning: sv + '-en', sources: ['mine'], errors: 0, lapses: 0, added: D, status: 'new', interval: 0, next: D }))
const built = buildSteps(
  ['cloze', 'choice', 'fix', 'read', 'read', 'write', 'dictation', 'translate'],
  pool.slice(0, 3),
  pool,
  {
    fix: [{ sentence: 'Jag ___ i Malmö.', answer: 'bor', hint: 'bo', rule: '', type: 'verb_tense', topic: 'present' }],
    translate: [],
    examples: [{ word: 'hus', sentence: 'Vi har ett stort hus.', form: 'hus' }],
    text: { title: 'T', body: 'Text.', questions: [{ q: 'A?', answer: 'a' }, { q: 'B?', answer: 'b' }] },
    write: { task: 'Skriv', length: '3', helpers: [] }
  },
  rng('b')
)
ok(built[0].kind === 'cloze' && built[1].kind === 'choice' && built[2].kind === 'fix', 'cloze uses model examples; choice and fix filled')
ok(built[3].kind === 'read' && built[4].kind === 'read' && built[5].kind === 'write', 'reading questions and writing task')
ok(built[7].kind === 'recall', 'a step without material becomes word recall')
ok(built[1].kind === 'choice' && built[1].options.length === 4 && built[1].options.includes('bil'), 'choice has the word and three others')

// Weekly report
const sessions: Session[] = [
  { date: D, minutes: 10, planned: 10, done: 10, bySkill: { vocab: { correct: 8, total: 10 } }, newMistakes: 1, newWords: 0 },
  { date: addDays(D, -1), minutes: 20, planned: 18, done: 18, bySkill: { vocab: { correct: 5, total: 10 } }, newMistakes: 0, newWords: 0 },
  { date: addDays(D, -8), minutes: 10, planned: 10, done: 10, bySkill: { vocab: { correct: 2, total: 10 } }, newMistakes: 0, newWords: 0 }
]
const w = weekly({ sessions, mistakes: journal.list, topics: [], words: pool, level: 'A2', today: D })
ok(w.days === 2 && w.minutes === 30 && w.streak === 2, 'week days, minutes and streak')
ok(w.skills.find(x => x.skill === 'vocab')!.now === 0.65 && w.skills.find(x => x.skill === 'vocab')!.before === 0.2, 'accuracy now vs last week')
ok(w.top[0].type === 'preposition', 'top mistakes from the journal')

// API guards
const bad = parsePracticeInput({ action: 'build', level: 'C2', counts: { fix: 1 } })
ok(bad.ok === false, 'level is checked')
const b = parsePracticeInput({ action: 'build', level: 'A2', explain: 'fa', theme: 'evil', topics: ['v2', 'nope'], mistakes: [{ type: 'hack', right: 'x' }], counts: { fix: 99, translate: 2, read: 2, write: 1, examples: 0 }, words: [{ sv: 'hus', meaning: 'house' }] })
ok(b.ok && b.value.action === 'build' && b.value.counts.fix === 6 && b.value.theme === 'daily life' && b.value.topics.join() === 'v2' && b.value.mistakes[0].type === 'other', 'build input is clamped and cleaned')
ok(b.ok && b.value.action === 'build' && /Persian/.test(buildPrompt(b.value)) && /fix: 6/.test(buildPrompt(b.value)) && !/write: 0/.test(buildPrompt(b.value)), 'build prompt asks only for what is needed')
ok(parsePracticeInput({ action: 'grade', level: 'A1', kind: 'write', answer: '' }).ok === false, 'grade needs an answer')
const g = parsePracticeInput({ action: 'grade', level: 'B1', explain: 'xx', kind: 'translate', prompt: 'I live in Malmö', reference: 'Jag bor i Malmö', answer: 'Jag bor på Malmö' })
ok(g.ok && g.value.action === 'grade' && g.value.explain === 'en' && /Jag bor på Malmö/.test(gradePrompt(g.value)), 'grade input and prompt')
const cb = cleanBuild({ fix: [{ sentence: 'Jag ___ här.', answer: 'bor', type: 'nope', topic: 'v2' }, { sentence: 'No gap', answer: 'x' }, { sentence: 'Two ___ gaps ___', answer: 'x' }], text: { body: 'Hej.', questions: [] } })
ok(cb && cb.fix.length === 1 && cb.fix[0].type === 'other' && cb.text === null, 'build output: one gap per sentence, known types, text needs questions')
ok(cleanBuild({}) === null, 'empty build output is refused')
const cg = cleanGrade({ ok: false, score: 3, corrected: 'Jag bor i Malmö', errors: [{ type: 'preposition', wrong: 'på', right: 'i', why: 'stad', topic: 'preposition' }, { type: 'x', wrong: 'a', right: 'a' }] })
ok(cg && cg.score === 1 && cg.errors.length === 1 && cg.errors[0].topic === 'preposition', 'grade output: clamped score, no non-errors')
ok(cleanGrade({ corrected: 'x' }) === null, 'grade output needs ok')

// Modes of the practice routine
ok(modeKinds('sentence', true, { words: 9, dueWords: 0, dueMistakes: 0 }).join() === 'translate,translate,translate,translate,translate', 'sentence mode: five sentences')
ok(modeKinds('grammar', true, { words: 9, dueWords: 0, dueMistakes: 0 }).join() === 'lesson,fix,fix,fix,fix,fix', 'grammar mode: lesson then five exercises')
ok(modeKinds('writing', true, { words: 9, dueWords: 0, dueMistakes: 0 }).join() === 'write' && modeKinds('reading', true, { words: 9, dueWords: 0, dueMistakes: 0 }).length === 4, 'writing and reading modes')
ok(modeKinds('vocabulary', true, { words: 9, dueWords: 0, dueMistakes: 0 }).length === 15 && modeKinds('vocabulary', false, { words: 2, dueWords: 0, dueMistakes: 0 }).length === 4, 'vocabulary: up to five words, own sentence only with the model')
ok(modeKinds('review', true, { words: 9, dueWords: 4, dueMistakes: 2 }).filter(k => k === 'fix').length === 2 && modeKinds('review', false, { words: 9, dueWords: 4, dueMistakes: 2 }).every(k => k !== 'fix'), 'review: due words and due mistakes')
ok(modeKinds('assess', false, { words: 9, dueWords: 0, dueMistakes: 0 }).length === 0 && modeKinds('sentence', false, { words: 9, dueWords: 0, dueMistakes: 0 }).every(k => k === 'recall'), 'without the model: no level check, word steps instead')
ok(levelFromAssess([{ level: 'A1', right: true }, { level: 'A1', right: true }, { level: 'A2', right: true }, { level: 'A2', right: false }, { level: 'B1', right: true }]) === 'A1', 'level check: a wrong A2 sentence stops at A1')
ok(levelFromAssess([{ level: 'A1', right: true }, { level: 'A1', right: true }, { level: 'A2', right: true }, { level: 'A2', right: true }, { level: 'B1', right: true }]) === 'B1', 'level check: all right is B1')
ok(daysAway([{ date: addDays(D, -4), minutes: 10, planned: 5, done: 5, bySkill: {}, newMistakes: 0, newWords: 0 }], D) === 4 && daysAway([], D) === Infinity, 'days since last practice')
ok(lightStart(['fix', 'translate', 'recall', 'read', 'choice', 'recall']).slice(0, 3).every(k => k === 'recall' || k === 'choice'), 'after a break, quick word steps come first')
const n1 = addNote([], 'Efter kan kommer infinitiv: Jag kan simma.', D, 'modal')
const n2 = addNote(n1.list, '  efter kan kommer infinitiv: jag kan simma ', D)
ok(n1.row !== null && n2.row === null && n2.list.length === 1, 'a teaching note is kept once')
const fixStep = { kind: 'fix' as const, sentence: 'Jag ___ simma.', answer: 'kan', hint: '', rule: 'r', type: 'verb_tense' as const, topic: 'modal', again: { sentence: 'Hon ___ köra.', answer: 'kan', hint: '' } }
const fu = followUpOf(fixStep)
ok(fu !== null && fu.kind === 'fix' && fu.followUp === true && followUpOf(fu) === null, 'one follow-up sentence on the same rule, never a chain')
ok(followUpOf({ kind: 'translate', source: 'x', answer: 'y', topic: '', level: 'A1', again: { source: 'a', answer: 'b' } }) === null, 'level-check sentences get no follow-up')
const vs = vocabSteps([pool[0]], null)
ok(vs[0].kind === 'recall' && !vs.some(x => x.kind === 'compose'), 'vocabulary steps: own sentence needs the model')
const lb = parsePracticeInput({ action: 'build', level: 'A2', explain: 'fa', counts: { fix: 5, lesson: 1 }, lessonTopic: 'modal' })
ok(lb.ok && lb.value.action === 'build' && /lesson:/.test(buildPrompt(lb.value)) && /ALL practise/.test(buildPrompt(lb.value)), 'grammar lesson prompt')
const ab = parsePracticeInput({ action: 'build', level: 'A1', counts: { assess: 5, translate: 3 } })
ok(ab.ok && ab.value.action === 'build' && ab.value.counts.translate === 0 && /A1, A1, A2, A2, B1/.test(buildPrompt(ab.value)), 'level-check prompt')
ok(parsePracticeInput({ action: 'grade', level: 'A1', kind: 'compose', prompt: 'hus', answer: 'Jag har ett hus.' }).ok, 'grade accepts an own sentence')
const cl = cleanBuild({ lesson: { topic: 'modal', title: 'kan', explain: 'line', examples: ['a', 'b'] }, fix: [{ sentence: 'Jag ___ här.', answer: 'bor', again: { sentence: 'no gap', answer: 'x' } }], translate: [{ source: 's', answer: 'a', level: 'A2', again: { source: 's2', answer: 'a2' } }] })
ok(cl && cl.lesson?.topic === 'modal' && cl.fix[0].again === null && cl.translate[0].again?.answer === 'a2' && cl.translate[0].level === 'A2', 'build output: lesson, follow-ups checked')
ok(cleanGrade({ ok: true, corrected: 'x', errors: [], tip: 'Efter kan: infinitiv' })?.tip === 'Efter kan: infinitiv', 'grade output keeps a teaching tip')
ok(/'note'/.test(readFileSync('supabase/migrations/20261218110000_practice_notes.sql', 'utf8')), 'notes migration present')

const trend = weeklyTrend([
  { date: D, minutes: 10, planned: 4, done: 4, bySkill: { vocab: { correct: 3, total: 4 } }, newMistakes: 0, newWords: 0 },
  { date: addDays(D, -8), minutes: 20, planned: 2, done: 2, bySkill: { grammar: { correct: 1, total: 2 } }, newMistakes: 0, newWords: 0 },
  { date: addDays(D, -9), minutes: 5, planned: 3, done: 0, bySkill: {}, newMistakes: 0, newWords: 0 }
], D, 3)
ok(trend.length === 3 && trend[2].accuracy === 0.75 && trend[1].minutes === 20 && trend[1].days === 1 && trend[0].answers === 0 && trend[2].start === addDays(D, -6), 'weekly trend: oldest first, empty weeks kept, unfinished days left out')

// Wiring
const academy = readFileSync('src/academy/Academy.tsx', 'utf8')
ok(/practice: '\/academy\/practice'/.test(academy) && /AcademyPractice/.test(academy), 'Academy has the practice route')
ok(/recordTap/.test(readFileSync('src/ui/ReadingLibrary.tsx', 'utf8')) && /recordTap/.test(readFileSync('src/ui/Ordberattelser.tsx', 'utf8')), 'taps are recorded while reading')
ok(/create table if not exists public\.practice_items/.test(readFileSync('supabase/migrations/20261218100000_daily_practice.sql', 'utf8')), 'migration present')
ok(!/from '\.\.\/db\//.test(readFileSync('src/practice/store.ts', 'utf8') + readFileSync('src/practice/model.ts', 'utf8')), 'practice code never opens the App database')

console.log(`PASS daily practice: ${checks} checks (intervals, answers, cloze, word list, journal, roadmap, plan, steps, weekly report, API guards, wiring)`)
