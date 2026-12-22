// Admin Studio controls (v0.8.8): word-bank import parsing, site settings, premium AI plan and analysis guards.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { jsLiteralToJson, parseBankInput } from '../src/practice/bankImport'
import { DEFAULT_SETTINGS, enabledMinutes, enabledThemes, normalizeSettings } from '../src/academy/siteSettings'
import { journalSummary } from '../src/practice/model'
import { readAiPlan } from '../src/server/aiSecurity'
import { ANALYZE_TOOL, analyzePrompt, anthropicBody, cleanAnalysis, parsePracticeInput, premiumOrder } from '../api/practice'
import { sectionTree, sectionWithChildren, type PostSection } from '../src/academy/postSections'

let n = 0
const ok = (name: string, fn: () => void) => {
  fn()
  n++
  void name
}

// --- word bank import ---------------------------------------------------------
ok('text lines with ; and a header', () => {
  const r = parseBankInput('word;en;level\nbil; car; A1; ماشین; noun\nspringa\trun\tA2\n# comment\nhus | house | b1', 'auto')
  assert.equal(r.format, 'text')
  assert.deepEqual(r.rows.map(x => [x.word, x.en, x.level]), [['bil', 'car', 'A1'], ['springa', 'run', 'A2'], ['hus', 'house', 'B1']])
  assert.equal(r.rows[0].fa, 'ماشین')
  assert.equal(r.rows[0].pos, 'noun')
  assert.deepEqual(r.errors, [])
})
ok('text without a level uses the fallback or reports the line', () => {
  assert.equal(parseBankInput('katt; cat', 'text').errors.length, 1)
  assert.equal(parseBankInput('katt; cat', 'text', 'A2').rows[0].level, 'A2')
})
ok('JSON, including the shipped vocab.json shape', () => {
  const r = parseBankInput('[{"sv":"vara","en":"be","l":"A1","t":"verb","f":["är","var"],"x":["Jag vill vara i tid.","…"]},{"word":"bok","level":"a2"},"loose"]', 'auto', 'B1')
  assert.equal(r.format, 'json')
  assert.deepEqual(r.rows.map(x => x.word), ['vara', 'bok', 'loose'])
  assert.deepEqual(r.rows[0].forms, ['är', 'var'])
  assert.equal(r.rows[0].example, 'Jag vill vara i tid.')
  assert.equal(r.rows[1].level, 'A2')
  assert.equal(r.rows[2].level, 'B1')
  assert.equal(parseBankInput('{"words":[{"word":"x","level":"C1"}]}', 'json').rows.length, 1)
})
ok('JavaScript literal is read, never run', () => {
  const src = `// my list
export default [
  { word: 'springa', en: 'run', level: 'A2', forms: ['springer', 'sprang',], n: -1.5e2 }, /* trailing */
  { word: "it's", level: 'B1' },
];`
  const r = parseBankInput(src, 'auto')
  assert.equal(r.format, 'js')
  assert.deepEqual(r.errors, [])
  assert.deepEqual(r.rows.map(x => x.word), ['springa', "it's"])
  assert.deepEqual(r.rows[0].forms, ['springer', 'sprang'])
  assert.equal(parseBankInput("const words = [{ word: 'a', level: 'A1' }]", 'auto').rows.length, 1)
  assert.equal(parseBankInput("module.exports = [{ word: 'a', level: 'A1' }]", 'auto').rows.length, 1)
  // Code is refused, not executed.
  for (const bad of ['[process.exit(1)]', '[{ word: fetch("x") }]', '[`${alert(1)}`]', '[1]; alert(1)', 'export default (() => [])()']) {
    const out = parseBankInput(bad, 'js')
    assert.equal(out.rows.length, 0, bad)
    assert.ok(out.errors.length > 0, bad)
  }
  assert.deepEqual(JSON.parse(jsLiteralToJson("{ a: 'b', }")), { a: 'b' })
})
ok('duplicates: the later row wins; at most 5000', () => {
  const r = parseBankInput('bil; car; A1\nBil; automobile; A2', 'text')
  assert.equal(r.rows.length, 1)
  assert.equal(r.rows[0].en, 'automobile')
  const many = Array.from({ length: 5005 }, (_, i) => `w${i}; x; A1`).join('\n')
  const big = parseBankInput(many, 'text')
  assert.equal(big.rows.length, 5000)
  assert.ok(big.errors.some(e => e.includes('5000')))
})
ok('the import function upserts and checks admin', () => {
  const sql = readFileSync('supabase/migrations/20261218120000_academy_admin_controls.sql', 'utf8')
  assert.match(sql, /academy_admin_import_words[\s\S]*public\.is_admin\(\)[\s\S]*on conflict \(lang, lower\(word\)\) do update/)
  assert.match(sql, /create trigger guard_ai_tier/)
  for (const fn of ['academy_admin_save_settings', 'academy_admin_update_user', 'academy_admin_add_admin', 'academy_admin_save_section', 'academy_admin_delete_section', 'academy_admin_import_words', 'academy_admin_delete_words']) {
    assert.match(sql, new RegExp(`function public\\.${fn}[\\s\\S]*?not public\\.is_admin\\(\\)`), fn)
    assert.match(sql, new RegExp(`revoke all on function public\\.${fn}\\([^)]*\\) from public, anon`), fn)
  }
})

// --- site settings ------------------------------------------------------------
ok('settings default to everything on and ignore junk', () => {
  assert.deepEqual(normalizeSettings(null), DEFAULT_SETTINGS)
  const s = normalizeSettings({
    sections: { posts: false, bogus: false, practice: 'no' },
    practice: { modes: { today: false, writing: false }, themes: { work: false }, minutes: { '10': false, '20': false, '30': false } },
    ai: { premiumModel: 'gpt-x', analysis: false }
  })
  assert.equal(s.sections.posts, false)
  assert.equal(s.sections.practice, true)
  assert.equal(s.practice.modes.today, true, 'the daily test cannot be turned off')
  assert.equal(s.practice.modes.writing, false)
  assert.ok(!enabledThemes(s).includes('work'))
  assert.deepEqual(enabledMinutes(s), [10, 20, 30], 'all lengths off falls back to all on')
  assert.equal(s.ai.premiumModel, 'claude-sonnet-5-5')
  assert.equal(s.ai.analysis, false)
  assert.deepEqual(enabledMinutes(normalizeSettings({ practice: { minutes: { '10': false } } })), [20, 30])
})

// --- premium AI ---------------------------------------------------------------
ok('plan from practice_ai_plan()', () => {
  assert.deepEqual(readAiPlan(null), { tier: 'free', model: 'claude-sonnet-5-5', analysis: false })
  assert.deepEqual(readAiPlan({ tier: 'premium', ai: { premiumModel: 'claude-opus-5-5' } }), { tier: 'premium', model: 'claude-opus-5-5', analysis: true })
  assert.equal(readAiPlan({ tier: 'premium', ai: { analysis: false } }).analysis, false)
  assert.equal(readAiPlan({ tier: 'free', ai: { analysis: true } }).analysis, false)
  assert.equal(readAiPlan({ tier: 'premium', ai: { premiumModel: 'evil' } }).model, 'claude-sonnet-5-5')
})
ok('premium puts Claude first and keeps the free providers as backup', () => {
  const all = ['gemini', 'groq', 'mistral', 'anthropic'] as const
  assert.deepEqual(premiumOrder(all, false), [...all])
  assert.deepEqual(premiumOrder(all, true), ['anthropic', 'gemini', 'groq', 'mistral'])
  assert.deepEqual(premiumOrder(['gemini', 'groq'] as const, true), ['gemini', 'groq'])
})
ok('analyze input and output guards', () => {
  const p = parsePracticeInput({ action: 'analyze', level: 'A2', explain: 'fa', summary: 'x'.repeat(9000) })
  assert.ok(p.ok)
  if (p.ok && p.value.action === 'analyze') {
    assert.equal(p.value.summary.length, 6000)
    assert.match(analyzePrompt(p.value), /Persian/)
  }
  assert.equal(parsePracticeInput({ action: 'analyze', level: 'A2', summary: '' }).ok, false)
  assert.equal(cleanAnalysis({ headline: '' , plan: ['a'] }), null)
  const c = cleanAnalysis({ headline: 'Good', level: 'Z9', strengths: ['a', 1], weaknesses: [{ area: 'Word order', why: 'v2', practice: 'x' }, { why: 'no area' }], plan: Array(9).fill('day') })
  assert.ok(c)
  assert.equal(c!.level, '')
  assert.deepEqual(c!.strengths, ['a'])
  assert.equal(c!.weaknesses.length, 1)
  assert.equal(c!.plan.length, 7)
})
ok('journal summary is compact and factual', () => {
  const text = journalSummary({
    level: 'A2',
    sessions: [{ date: '2026-12-17', minutes: 20, planned: 10, done: 9, bySkill: { grammar: { correct: 4, total: 5 } }, newMistakes: 1, newWords: 2 }],
    mistakes: [{ id: 'm', type: 'word order', wrong: 'Idag jag går', right: 'Idag går jag', rule: 'V2', count: 3, first: '2026-12-01', last: '2026-12-17', step: 0, due: '2026-12-18' } as never],
    topics: [{ id: 'v2', status: 'practising', goodDays: [] }],
    words: []
  })
  assert.match(text, /Level now: A2/)
  assert.match(text, /2026-12-17: 20 min, 9\/10 steps; grammar 4\/5/)
  assert.match(text, /word order ×3: "Idag jag går" → "Idag går jag"/)
  assert.ok(text.length <= 6000)
})

ok('Claude request works on the 5.5 models', () => {
  for (const model of ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5']) {
    const body = anthropicBody(ANALYZE_TOOL, 'Analyse.', model, 3000) as Record<string, unknown>
    assert.equal('temperature' in body, false)
    assert.deepEqual(body.tool_choice, { type: 'auto' })
    assert.equal(body.model, model)
    assert.ok((body.max_tokens as number) > 3000)
    assert.match(JSON.stringify(body.messages), /analyze_journal tool/)
  }
})

// --- article sections ---------------------------------------------------------
ok('section tree and filters', () => {
  const s = (id: string, parent: string | null, sort: number): PostSection => ({ id, parent_id: parent, slug: id, name_i18n: { en: id }, description_i18n: {}, sort_order: sort, status: 'active' })
  const list = [s('vocab', null, 20), s('grammar', null, 10), s('verbs', 'grammar', 2), s('nouns', 'grammar', 1)]
  assert.deepEqual(sectionTree(list).map(t => [t.section.id, t.children.map(c => c.id)]), [['grammar', ['nouns', 'verbs']], ['vocab', []]])
  assert.deepEqual([...sectionWithChildren(list, 'grammar')].sort(), ['grammar', 'nouns', 'verbs'])
})

console.log(`PASS admin controls: ${n} checks (word-bank import text/JSON/JS without running code, settings, premium AI order and analysis, sections).`)
