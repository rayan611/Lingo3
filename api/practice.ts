import { authenticateAiRequest, enforceAiRateLimit } from '../src/server/aiSecurity.js'
import { callDeepSeek, callGroq, callMistral, configuredProviders, firstAnswer, modelFor, readGroq, type ToolSpec } from '../src/server/aiFallback.js'
import { MISTAKE_TYPES, ROADMAP } from '../src/practice/model.js'

/**
 * Vercel serverless function for the Academy daily practice (Swedish up to B1).
 *
 *   action "build"  writes today's model-made items in one answer: sentences to complete for grammar points and
 *                   recurring mistakes, sentences to translate into Swedish, example sentences for words that have
 *                   none, a short text with questions, and a writing task.
 *   action "grade"  checks one free answer (translation, writing, answer to a text question): corrected version,
 *                   each real mistake with its type, a more natural version, and a short note.
 *
 * Same providers, key handling and fallback as /api/ord. "build" uses the story bucket (20/h), "grade" the
 * translate bucket (60/h).
 */
const GEMINI_KEY = process.env.GEMINI_API_KEY
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY
const GROQ_KEY = process.env.GROQ_API_KEY
const MISTRAL_KEY = process.env.MISTRAL_API_KEY
const DEEPSEEK_KEY = process.env.DEEPSEEK_API_KEY
const PROVIDERS = configuredProviders({ gemini: GEMINI_KEY, groq: GROQ_KEY, mistral: MISTRAL_KEY, deepseek: DEEPSEEK_KEY, anthropic: ANTHROPIC_KEY })
const MODEL_OVERRIDE = process.env.LINGUA_STORY_MODEL ?? process.env.LINGUA_MODEL

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'
const GEMINI_URL = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

export const maxDuration = 60
const UPSTREAM_TIMEOUT_MS = 50_000

type Json = Record<string, unknown>
const isRecord = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, len: number) => (typeof v === 'string' ? v.trim().slice(0, len) : '')
const strings = (v: unknown, max: number, len: number) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, len)).filter(Boolean).slice(0, max) : []
const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0)

const LEVELS = new Set(['A1', 'A2', 'B1', 'B2'])
const EXPLAIN: Record<string, string> = { en: 'English', fa: 'Persian (Farsi)', sv: 'simple Swedish', de: 'German' }
const TYPES: ReadonlySet<string> = new Set(MISTAKE_TYPES)
const TOPIC_IDS: ReadonlySet<string> = new Set(ROADMAP.map((r) => r.id))
export const THEMES = ['work', 'energy', 'wind power', 'travel', 'family', 'daily life', 'health', 'school', 'shopping', 'nature', 'food']

export type BuildReq = {
  action: 'build'; level: string; explain: string; theme: string
  words: { sv: string; meaning: string }[]
  topics: string[]
  mistakes: { type: string; wrong: string; right: string; rule: string }[]
  counts: { fix: number; translate: number; read: number; write: number; examples: number; lesson: number; assess: number }
  lessonTopic: string
}
export type GradeReq = {
  action: 'grade'; level: string; explain: string; kind: 'translate' | 'write' | 'read' | 'compose'
  prompt: string; reference: string; answer: string; text: string
}

export function parsePracticeInput(raw: unknown): { ok: true; value: BuildReq | GradeReq } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: 'Request body must be a JSON object.' }
  const level = LEVELS.has(String(raw.level)) ? String(raw.level) : null
  if (!level) return { ok: false, error: 'level must be A1, A2, B1 or B2.' }
  const explain = EXPLAIN[String(raw.explain)] ? String(raw.explain) : 'en'
  if (raw.action === 'build') {
    const c = isRecord(raw.counts) ? raw.counts : {}
    const assess = int(c.assess, 5)
    const counts = { fix: int(c.fix, 6), translate: assess ? 0 : int(c.translate, 5), read: int(c.read, 4), write: int(c.write, 1), examples: int(c.examples, 15), lesson: int(c.lesson, 1), assess }
    if (counts.fix + counts.translate + counts.read + counts.write + counts.examples + counts.lesson + counts.assess === 0) return { ok: false, error: 'Nothing to build.' }
    const words = (Array.isArray(raw.words) ? raw.words : []).filter(isRecord)
      .map((w) => ({ sv: str(w.sv, 80), meaning: str(w.meaning, 120) })).filter((w) => w.sv).slice(0, 20)
    const topics = strings(raw.topics, 6, 40).filter((t) => TOPIC_IDS.has(t))
    const mistakes = (Array.isArray(raw.mistakes) ? raw.mistakes : []).filter(isRecord)
      .map((m) => ({ type: TYPES.has(String(m.type)) ? String(m.type) : 'other', wrong: str(m.wrong, 200), right: str(m.right, 200), rule: str(m.rule, 200) }))
      .filter((m) => m.right).slice(0, 6)
    const theme = THEMES.includes(String(raw.theme)) ? String(raw.theme) : 'daily life'
    const lessonTopic = TOPIC_IDS.has(String(raw.lessonTopic)) ? String(raw.lessonTopic) : (topics[0] ?? '')
    if (counts.lesson && !lessonTopic) return { ok: false, error: 'lessonTopic is required for a lesson.' }
    return { ok: true, value: { action: 'build', level, explain, theme, words, topics, mistakes, counts, lessonTopic } }
  }
  if (raw.action === 'grade') {
    const kind = raw.kind === 'translate' || raw.kind === 'write' || raw.kind === 'read' || raw.kind === 'compose' ? raw.kind : null
    if (!kind) return { ok: false, error: 'kind must be translate, write, read or compose.' }
    const answer = str(raw.answer, 1500)
    if (!answer) return { ok: false, error: 'answer is required.' }
    return { ok: true, value: { action: 'grade', level, explain, kind, prompt: str(raw.prompt, 600), reference: str(raw.reference, 600), answer, text: str(raw.text, 2500) } }
  }
  return { ok: false, error: 'action must be build or grade.' }
}

const topicTitle = (id: string) => ROADMAP.find((r) => r.id === id)?.title.en ?? id

export function buildPrompt(r: BuildReq): string {
  const parts: string[] = [
    `You prepare a short daily Swedish practice for one adult learner at CEFR ${r.level} (target: B1). Everyday theme today: ${r.theme}. Explanations and prompts for the learner are written in ${EXPLAIN[r.explain]}. Swedish must be correct, natural and at ${r.level} level. Vary sentences; never repeat one.`,
  ]
  if (r.counts.lesson) {
    parts.push(`lesson: a short grammar lesson on "${topicTitle(r.lessonTopic)}" for ${r.level}. topic = "${r.lessonTopic}"; title = the point in ${EXPLAIN[r.explain]}; explain = at most three short lines in ${EXPLAIN[r.explain]} (the rule and when it is used); examples = exactly two Swedish example sentences.`)
  }
  if (r.counts.fix) {
    if (r.counts.lesson) {
      parts.push(`fix: ${r.counts.fix} gap sentences in Swedish that ALL practise "${topicTitle(r.lessonTopic)}" (topic = "${r.lessonTopic}"), ordered from easy recognition to building the form. sentence = the Swedish sentence with exactly one gap written as ___ ; answer = the word or short phrase for the gap; hint = a short cue in ${EXPLAIN[r.explain]} without the answer; rule = one sentence in ${EXPLAIN[r.explain]}; type = one of ${MISTAKE_TYPES.join(', ')}; again = one more NEW gap sentence on the same rule (sentence, answer, hint) used if the learner gets this one wrong.`)
    }
  }
  if (r.counts.fix && !r.counts.lesson) {
    const focus = [
      ...r.mistakes.map((m) => `a recurring mistake (${m.type}): learner wrote "${m.wrong}", correct is "${m.right}"${m.rule ? ` (${m.rule})` : ''}`),
      ...r.topics.map((t) => `grammar point: ${topicTitle(t)}`),
    ]
    parts.push(`fix: ${r.counts.fix} gap sentences in Swedish. Each one practises one of these, recurring mistakes first, with a NEW sentence (never the learner's own): ${focus.join('; ') || 'basic word order and verb forms'}.
For each: sentence = the Swedish sentence with exactly one gap written as ___ ; answer = the one word or short phrase that fills the gap; hint = a short cue in ${EXPLAIN[r.explain]} (for example the base form of the verb in brackets, or which rule applies), without giving the answer; rule = one-sentence explanation in ${EXPLAIN[r.explain]}; type = one of ${MISTAKE_TYPES.join(', ')}; topic = the grammar point id it practises, one of ${[...TOPIC_IDS].join(', ')}; again = one more NEW gap sentence on the same rule (sentence, answer, hint), used if the learner gets this one wrong.`)
  }
  if (r.counts.translate) {
    parts.push(`translate: ${r.counts.translate} short sentences for the learner to translate INTO Swedish. source = the sentence in ${r.explain === 'sv' ? 'English' : EXPLAIN[r.explain]}; answer = one natural Swedish translation; topic = the grammar point id it practises (prefer: ${r.topics.join(', ') || 'v2'}); again = one more NEW sentence on the same grammar point (source, answer), used if the learner gets this one wrong. Use these words where natural: ${r.words.slice(0, 8).map((w) => w.sv).join(', ') || 'any everyday words'}.`)
  }
  if (r.counts.assess) {
    parts.push(`translate: exactly 5 sentences to measure the learner's level, from easy to hard, at levels A1, A1, A2, A2, B1 in that order. source = the sentence in ${r.explain === 'sv' ? 'English' : EXPLAIN[r.explain]}; answer = one natural Swedish translation; level = its CEFR level (A1, A2 or B1); topic = the grammar point id it tests. Each sentence tests a different point.`)
  }
  if (r.counts.examples) {
    const list = r.words.slice(0, r.counts.examples).map((w) => (w.meaning ? `${w.sv} (${w.meaning})` : w.sv)).join('; ')
    parts.push(`examples: for each of these words one short Swedish sentence at ${r.level} that contains the word (inflect it if needed): ${list}. word = the word as given; sentence = the Swedish sentence; form = the exact form of the word as it appears in the sentence.`)
  }
  if (r.counts.read) {
    parts.push(`text: a Swedish text of ${r.level === 'A1' ? '50-70' : r.level === 'A2' ? '80-120' : '130-180'} words about ${r.theme}, with a Swedish title, then ${r.counts.read} questions in Swedish about it (one fact each, answerable from the text), each with a short model answer in Swedish. Do not translate the text.`)
  }
  if (r.counts.write) {
    parts.push(`write: one writing task. task = what to write about (in ${EXPLAIN[r.explain]}), length = ${r.level === 'A1' ? '3-5 sentences' : r.level === 'A2' ? '6-8 sentences' : '80-150 words'}, helpers = 4-6 useful Swedish words or phrases.`)
  }
  parts.push('Leave out any part that was not asked for.')
  return parts.join('\n\n')
}

export function gradePrompt(r: GradeReq): string {
  const task = r.kind === 'translate'
    ? `The learner translated this into Swedish: "${r.prompt}". A model translation is "${r.reference}" (other correct translations are fine).`
    : r.kind === 'read'
      ? `The learner answered a question about this Swedish text.\nText: """${r.text}"""\nQuestion: "${r.prompt}"\nModel answer: "${r.reference}" (judge understanding; a short answer is fine).`
      : r.kind === 'compose'
        ? `The learner wrote one Swedish sentence of their own that should use the word "${r.prompt}" correctly (any correct form is fine).`
        : `The learner wrote a short Swedish text for this task: "${r.prompt}".`
  return `You are a kind, honest Swedish teacher for an adult learner at CEFR ${r.level}. ${task}
Learner's answer: """${r.answer}"""

Return:
- ok: true if the answer is acceptable Swedish that says the right thing (small stylistic differences are fine), else false.
- score: 0 to 1.
- corrected: the learner's answer with the fewest changes needed to be correct (same meaning; if already correct, repeat it).
- errors: every real error, none invented. Each: type (one of ${MISTAKE_TYPES.join(', ')}), wrong (the learner's words), right (the corrected words), why (one short sentence in ${EXPLAIN[r.explain]}), topic (one of ${[...TOPIC_IDS].join(', ')} if it fits, else empty). Do not count style preferences as errors.
- better: a more natural or more professional version in Swedish (may equal corrected).
- note: one short, specific encouraging sentence in ${EXPLAIN[r.explain]} about what was right or better than before. No general praise.
- tip: if this answer shows a rule or usage worth remembering, one short teaching point in ${EXPLAIN[r.explain]} with a Swedish example; otherwise empty.`
}

const BUILD_PROPS = {
  fix: { type: 'array', items: { type: 'object', properties: { sentence: { type: 'string' }, answer: { type: 'string' }, hint: { type: 'string' }, rule: { type: 'string' }, type: { type: 'string' }, topic: { type: 'string' }, again: { type: 'object', properties: { sentence: { type: 'string' }, answer: { type: 'string' }, hint: { type: 'string' } } } }, required: ['sentence', 'answer'] } },
  translate: { type: 'array', items: { type: 'object', properties: { source: { type: 'string' }, answer: { type: 'string' }, topic: { type: 'string' }, level: { type: 'string' }, again: { type: 'object', properties: { source: { type: 'string' }, answer: { type: 'string' } } } }, required: ['source', 'answer'] } },
  lesson: { type: 'object', properties: { topic: { type: 'string' }, title: { type: 'string' }, explain: { type: 'string' }, examples: { type: 'array', items: { type: 'string' } } } },
  examples: { type: 'array', items: { type: 'object', properties: { word: { type: 'string' }, sentence: { type: 'string' }, form: { type: 'string' } }, required: ['word', 'sentence'] } },
  text: { type: 'object', properties: { title: { type: 'string' }, body: { type: 'string' }, questions: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, answer: { type: 'string' } }, required: ['q', 'answer'] } } } },
  write: { type: 'object', properties: { task: { type: 'string' }, length: { type: 'string' }, helpers: { type: 'array', items: { type: 'string' } } } },
}
const GRADE_PROPS = {
  ok: { type: 'boolean' }, score: { type: 'number' }, corrected: { type: 'string' },
  errors: { type: 'array', items: { type: 'object', properties: { type: { type: 'string' }, wrong: { type: 'string' }, right: { type: 'string' }, why: { type: 'string' }, topic: { type: 'string' } }, required: ['type', 'right'] } },
  better: { type: 'string' }, note: { type: 'string' }, tip: { type: 'string' },
}
const toolOf = (name: string, props: unknown, required: string[]): ToolSpec => ({ name, description: 'Return the result.', input_schema: { type: 'object', properties: props, required } })
const BUILD_TOOL = toolOf('write_practice', BUILD_PROPS, [])
const GRADE_TOOL = toolOf('grade_answer', GRADE_PROPS, ['ok', 'corrected', 'errors'])
const upper = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(upper)
  if (isRecord(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'type' && typeof x === 'string' ? x.toUpperCase() : upper(x)]))
  return v
}

// Calling-convention block, duplicated in every api/ file on purpose (see api/story.ts).
type NodeResponse = {
  statusCode: number
  setHeader: (k: string, v: string) => void
  end: (body?: string) => void
}

type NodeRequest = {
  method?: string
  url?: string
  headers: Record<string, string | string[] | undefined>
  body?: unknown
}

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

/** The body as text, whether the platform parsed it for us or did not. */
function rawBody(body: unknown): string | undefined {
  if (body === undefined || body === null) return undefined
  if (typeof body === 'string') return body
  if (body instanceof Uint8Array) return new TextDecoder().decode(body)
  return JSON.stringify(body)
}

function toWebRequest(req: NodeRequest, fallbackPath: string): Request {
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers ?? {})) {
    if (typeof value === 'string') headers.set(key, value)
    else if (Array.isArray(value)) headers.set(key, value.join(', '))
  }
  // Vercel has already parsed a JSON body into req.body by this point, so it is
  // re-serialised rather than read from the stream, which is consumed.
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  return new Request(`https://local${req.url ?? fallbackPath}`, {
    method: req.method ?? 'GET',
    headers,
    body: hasBody ? rawBody(req.body) : undefined,
  })
}

/**
 * Wraps a web-style handler so it works under either convention, and so
 * nothing thrown inside reaches the platform's error page — an HTML 500 is
 * unreadable to the app, which can then only report the status number.
 */
function makeHandler(
  respond: (req: Request) => Promise<Response>,
  fallbackPath: string,
) {
  const guarded = async (req: Request): Promise<Response> => {
    try {
      return await respond(req)
    } catch (err) {
      console.error('[practice.ts] unhandled request error', err instanceof Error ? err.name : 'unknown')
      return json({ error: 'Unexpected server error. Please try again.' }, 500)
    }
  }

  return async function handler(
    req: Request | NodeRequest,
    res?: NodeResponse,
  ): Promise<Response | void> {
    if (!res || typeof res.setHeader !== 'function') {
      return guarded(req as Request)
    }
    const response = await guarded(toWebRequest(req as NodeRequest, fallbackPath))
    res.statusCode = response.status
    response.headers.forEach((value, key) => res.setHeader(key, value))
    res.end(await response.text())
  }
}

export default makeHandler(respond, '/api/practice')

async function respond(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const auth = await authenticateAiRequest(req)
  if (auth.ok === false) return json({ error: auth.message }, auth.status)
  if (PROVIDERS.length === 0) return json({ error: 'No model key is configured on the server.' }, 500)

  let body: unknown
  try { body = await req.json() } catch { return json({ error: 'Invalid JSON body.' }, 400) }
  const parsed = parsePracticeInput(body)
  if (parsed.ok === false) return json({ error: parsed.error }, 400)
  const input = parsed.value

  const build = input.action === 'build'
  const rate = build
    ? await enforceAiRateLimit(req, auth.userId, 'story', 20)
    : await enforceAiRateLimit(req, auth.userId, 'translate', 60)
  if (rate.allowed === false) return json({ error: rate.message }, rate.status)

  const tool = build ? BUILD_TOOL : GRADE_TOOL
  const props = build ? BUILD_PROPS : GRADE_PROPS
  const required = build ? [] : ['ok', 'corrected', 'errors']
  const prompt = build ? buildPrompt(input) : gradePrompt(input)
  const temperature = build ? 0.8 : 0.1
  const maxTokens = build ? 7000 : 2000

  const result = await firstAnswer(
    PROVIDERS.map((provider) => ({
      provider,
      call: (signal: AbortSignal) => {
        const model = modelFor(provider, PROVIDERS, MODEL_OVERRIDE)
        if (provider === 'gemini') return callGemini(prompt, GEMINI_KEY!, signal, model, props, required, temperature)
        if (provider === 'groq') return callGroq(tool, prompt, GROQ_KEY!, signal, model, { maxTokens, temperature })
        if (provider === 'mistral') return callMistral(tool, prompt, MISTRAL_KEY!, signal, model, { maxTokens, temperature })
        if (provider === 'deepseek') return callDeepSeek(tool, prompt, DEEPSEEK_KEY!, signal, model, { maxTokens, temperature })
        return callAnthropic(tool, prompt, ANTHROPIC_KEY!, signal, model, maxTokens, temperature)
      },
      read: (data: unknown) => {
        const raw = provider === 'gemini' ? readGemini(data) : provider === 'anthropic' ? readAnthropic(tool.name)(data) : readGroq(tool.name)(data)
        return raw && (build ? cleanBuild(raw) : cleanGrade(raw))
      },
    })),
    UPSTREAM_TIMEOUT_MS, 'practice.ts', 'The model took too long. Try again.',
  )
  if (result.ok === false) return json({ error: result.error }, result.status)
  return json(result.value, 200)
}

const typeOf = (v: unknown) => (TYPES.has(String(v)) ? String(v) : 'other')
const topicOf = (v: unknown) => (TOPIC_IDS.has(String(v)) ? String(v) : '')

export function cleanBuild(raw: unknown) {
  if (!isRecord(raw)) return null
  const list = (v: unknown) => (Array.isArray(v) ? v.filter(isRecord) : [])
  const oneGap = (s: string) => (s.match(/_{2,}/g)?.length ?? 0) === 1
  const fixAgain = (v: unknown) => {
    if (!isRecord(v)) return null
    const a = { sentence: str(v.sentence, 300), answer: str(v.answer, 80), hint: str(v.hint, 160) }
    return a.answer && oneGap(a.sentence) ? a : null
  }
  const translateAgain = (v: unknown) => {
    if (!isRecord(v)) return null
    const a = { source: str(v.source, 300), answer: str(v.answer, 300) }
    return a.source && a.answer ? a : null
  }
  const fix = list(raw.fix)
    .map((f) => ({ sentence: str(f.sentence, 300), answer: str(f.answer, 80), hint: str(f.hint, 160), rule: str(f.rule, 300), type: typeOf(f.type), topic: topicOf(f.topic), again: fixAgain(f.again) }))
    .filter((f) => f.answer && oneGap(f.sentence)).slice(0, 6)
  const translate = list(raw.translate)
    .map((t) => ({ source: str(t.source, 300), answer: str(t.answer, 300), topic: topicOf(t.topic), level: LEVELS.has(String(t.level)) ? String(t.level) : '', again: translateAgain(t.again) }))
    .filter((t) => t.source && t.answer).slice(0, 5)
  const ls = isRecord(raw.lesson) ? raw.lesson : null
  const lesson = ls && str(ls.explain, 600) ? { topic: topicOf(ls.topic), title: str(ls.title, 160), explain: str(ls.explain, 600), examples: strings(ls.examples, 3, 300) } : null
  const examples = list(raw.examples)
    .map((e) => ({ word: str(e.word, 80), sentence: str(e.sentence, 300), form: str(e.form, 80) }))
    .filter((e) => e.word && e.sentence).slice(0, 12)
  const t = isRecord(raw.text) ? raw.text : null
  const text = t && str(t.body, 2500)
    ? { title: str(t.title, 160), body: str(t.body, 2500), questions: list(t.questions).map((q) => ({ q: str(q.q, 300), answer: str(q.answer, 300) })).filter((q) => q.q && q.answer).slice(0, 4) }
    : null
  const w = isRecord(raw.write) ? raw.write : null
  const write = w && str(w.task, 400) ? { task: str(w.task, 400), length: str(w.length, 60), helpers: strings(w.helpers, 8, 80) } : null
  if (!fix.length && !translate.length && !examples.length && !text && !write && !lesson) return null
  return { fix, translate, lesson, examples, text: text && text.questions.length ? text : null, write }
}

export function cleanGrade(raw: unknown) {
  if (!isRecord(raw) || typeof raw.ok !== 'boolean') return null
  const errors = (Array.isArray(raw.errors) ? raw.errors : []).filter(isRecord)
    .map((e) => ({ type: typeOf(e.type), wrong: str(e.wrong, 200), right: str(e.right, 200), why: str(e.why, 300), topic: topicOf(e.topic) }))
    .filter((e) => e.right && e.right !== e.wrong).slice(0, 8)
  const score = typeof raw.score === 'number' && Number.isFinite(raw.score) ? Math.max(0, Math.min(1, raw.score)) : raw.ok ? 1 : 0
  return { ok: raw.ok, score, corrected: str(raw.corrected, 1500), errors, better: str(raw.better, 1500), note: str(raw.note, 300), tip: str(raw.tip, 400) }
}
function callAnthropic(tool: ToolSpec, prompt: string, key: string, signal: AbortSignal, model: string, maxTokens: number, temperature: number) {
  return fetch(ANTHROPIC_URL, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: maxTokens, temperature, tools: [tool], tool_choice: { type: 'tool', name: tool.name }, messages: [{ role: 'user', content: prompt }] }),
  })
}

function readAnthropic(toolName: string) {
  return (data: unknown): unknown => {
    const content = (data as { content?: Array<{ type: string; name?: string; input?: unknown }> }).content
    return content?.find((c) => c.type === 'tool_use' && c.name === toolName)?.input ?? null
  }
}

async function callGemini(prompt: string, key: string, signal: AbortSignal, model: string, props: unknown, required: string[], temperature: number) {
  const url = `${GEMINI_URL(model)}?key=${encodeURIComponent(key)}`
  const send = (withThinking: boolean) => fetch(url, {
    method: 'POST', signal, headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature, maxOutputTokens: 8192, responseMimeType: 'application/json',
        responseSchema: { type: 'OBJECT', properties: upper(props), required }, ...(withThinking ? { thinkingLevel: 'low' } : {}) },
    }),
  })
  const res = await send(true)
  if (res.status !== 400) return res
  const detail = await res.text()
  if (!/thinking/i.test(detail)) return new Response(detail, { status: 400, headers: res.headers })
  return send(false)
}

function readGemini(data: unknown): unknown {
  const candidate = (data as { candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> }).candidates?.[0]
  const reason = candidate?.finishReason
  if (reason && reason !== 'STOP') {
    throw new Error(reason === 'MAX_TOKENS' ? 'The model ran out of room before finishing. Try again.' : 'The model declined to write this text.')
  }
  const text = (candidate?.content?.parts ?? []).filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('')
  if (!text) return null
  try { return JSON.parse(text) } catch { throw new Error('The model returned something that was not complete.') }
}
