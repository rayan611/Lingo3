import { authenticateAiRequest, enforceAiRateLimit } from '../src/server/aiSecurity.js'
import { callDeepSeek, callGroq, callMistral, configuredProviders, firstAnswer, modelFor, readGroq, type ToolSpec } from '../src/server/aiFallback.js'
import { LANGS, LANG_PROMPT_NAMES } from '../src/db/langs.js'

/**
 * Vercel serverless function for Ordberättelser.
 *
 *   action "story"  writes a Swedish text (200-300 words) that uses words from the
 *                   learner's bank, with an English translation, a list of the
 *                   bank words used and a few grammar notes.
 *   action "gloss"  gives the meaning of word forms from a text in the (one or
 *                   two) languages the reader picked for the tap-a-word card.
 *
 * Same providers, key handling and fallback as /api/story. The two actions use
 * the story and translate hourly buckets respectively.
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

const NAMES = LANG_PROMPT_NAMES as Record<string, string>
const LANG_SET: ReadonlySet<string> = new Set(LANGS)
const LEVEL_SET = new Set(['A1', 'A2', 'B1', 'B2'])

export const MODES: Record<string, string> = {
  story: 'short fictional story with characters, a small conflict and an ending',
  sweden: 'true, interesting factual text about Sweden (history, nature, society, culture, traditions or the Swedish language)',
  world: 'true, interesting factual text about a place, a culture or a historical event somewhere in the world',
  science: 'true, clear popular-science text about one scientific phenomenon or discovery',
  news: "news-style digest of 3-4 notable recent developments you know about. You have no live internet access, so open with 'Enligt det senaste jag känner till' and only report things you are confident happened",
}

type Json = Record<string, unknown>
const isRecord = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const strings = (v: unknown, max: number, len: number) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, len)).filter(Boolean).slice(0, max) : []

export type StoryReq = { action: 'story'; mode: string; levels: string[]; words: { sv: string; en: string }[]; avoid: string[]; langs: string[] }
export type GlossReq = { action: 'gloss'; text: string; forms: string[]; langs: string[] }

export function parseOrdInput(raw: unknown): { ok: true; value: StoryReq | GlossReq } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: 'Request body must be a JSON object.' }
  if (Array.isArray(raw.langs) && raw.langs.length > 2) return { ok: false, error: 'langs must hold one or two supported languages.' }
  const langs = [...new Set(strings(raw.langs, 2, 8))]
  if (!langs.length || !langs.every((l) => LANG_SET.has(l))) return { ok: false, error: 'langs must hold one or two supported languages.' }
  if (raw.action === 'story') {
    const mode = typeof raw.mode === 'string' && MODES[raw.mode] ? raw.mode : null
    if (!mode) return { ok: false, error: 'mode is not supported.' }
    const levels = strings(raw.levels, 4, 2).filter((l) => LEVEL_SET.has(l))
    if (!levels.length) return { ok: false, error: 'levels must hold at least one of A1, A2, B1, B2.' }
    const words = (Array.isArray(raw.words) ? raw.words : []).filter(isRecord)
      .map((w) => ({ sv: String(w.sv ?? '').trim().slice(0, 120), en: String(w.en ?? '').trim().slice(0, 120) })).filter((w) => w.sv).slice(0, 30)
    if (words.length < 5) return { ok: false, error: 'Not enough words to build a text from.' }
    return { ok: true, value: { action: 'story', mode, levels, words, avoid: strings(raw.avoid, 8, 120), langs } }
  }
  if (raw.action === 'gloss') {
    const text = typeof raw.text === 'string' ? raw.text.trim().slice(0, 3000) : ''
    const forms = [...new Set(strings(raw.forms, 120, 60))]
    if (!text || !forms.length) return { ok: false, error: 'text and forms are required.' }
    return { ok: true, value: { action: 'gloss', text, forms, langs } }
  }
  return { ok: false, error: 'action must be story or gloss.' }
}

function storyPrompt(r: StoryReq): string {
  const lv = r.levels.length === 1 ? `CEFR level ${r.levels[0]}`
    : `a mix of CEFR levels ${r.levels.join(', ')} (vary the sentences: some simple at ${r.levels[0]}, some harder at ${r.levels[r.levels.length - 1]})`
  const list = r.words.map((w) => (w.en ? `${w.sv} = ${w.en}` : w.sv)).join('; ')
  return `You write Swedish reading practice for a learner at ${lv} (the learner also knows English and German).
Write a ${MODES[r.mode]}. Language: Swedish. Length: 200-300 words in 3-5 paragraphs, plus a short Swedish title.
${r.avoid.length ? `Choose a clearly different topic from these earlier texts: ${r.avoid.join(' | ')}.\n` : ''}
Target words from the learner's vocabulary list (format "swedish = english"; a slash separates alternatives, use any one): ${list}
Use at least ${Math.min(12, r.words.length)} of them naturally (more is better). Inflect them freely. Keep the sentence structure at the chosen level so word meanings are clear from context.

Grammar variety is required, appropriate to the level:
- verbs in presens, preteritum, perfekt or pluskvamperfekt, future (ska / kommer att), imperativ, infinitive after modal verbs
- nouns indefinite and definite, singular and plural; adjectives agreeing with en/ett/plural/definite
- inverted V2 word order after an opening adverbial; subordinate clauses (att, som, när, eftersom, om) with correct placement of "inte"
- at least one s-passive or deponent verb, one reflexive verb, one comparative or superlative
Facts must be true; leave out any detail you are unsure of.

Return: title (Swedish), title_en (English), paragraphs (Swedish, one string each), en (faithful English translation, same paragraph breaks), used (each target word you used, copied exactly as written before the = sign), grammar (4-5 items: example = short phrase copied from the Swedish text, note = one-sentence English explanation).`
}

function glossPrompt(r: GlossReq): string {
  const names = r.langs.map((l) => `${l} = ${NAMES[l]}`).join('; ')
  return `Swedish text:
"""
${r.text}
"""
For EACH of these word forms from the text give its meaning in this context, in these languages (code = language): ${names}.
Word forms: ${r.forms.join(', ')}
For every form return: form (exactly as listed), base (dictionary form), pos (noun|verb|adj|adv|pron|prep|conj|num|name|other), note (short note for inflected forms such as "preteritum of springa", else empty) and meanings: one item per requested language with lang (the code) and text (a short, natural meaning or translation in that language; for a proper name give the name).`
}

const STORY_PROPS = {
  title: { type: 'string' }, title_en: { type: 'string' },
  paragraphs: { type: 'array', items: { type: 'string' } },
  en: { type: 'array', items: { type: 'string' } },
  used: { type: 'array', items: { type: 'string' } },
  grammar: { type: 'array', items: { type: 'object', properties: { example: { type: 'string' }, note: { type: 'string' } }, required: ['example', 'note'] } },
}
const GLOSS_PROPS = {
  items: { type: 'array', items: { type: 'object', properties: {
    form: { type: 'string' }, base: { type: 'string' }, pos: { type: 'string' }, note: { type: 'string' },
    meanings: { type: 'array', items: { type: 'object', properties: { lang: { type: 'string' }, text: { type: 'string' } }, required: ['lang', 'text'] } },
  }, required: ['form', 'meanings'] } },
}
const toolOf = (name: string, props: unknown, required: string[]): ToolSpec => ({ name, description: 'Return the result.', input_schema: { type: 'object', properties: props, required } })
const STORY_TOOL = toolOf('write_story', STORY_PROPS, ['title', 'paragraphs', 'en'])
const GLOSS_TOOL = toolOf('write_gloss', GLOSS_PROPS, ['items'])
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
      console.error('[ord.ts] unhandled request error', err instanceof Error ? err.name : 'unknown')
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

// ---------------------------------------------------------------------------
// Authentication and shared rate limiting live in src/server/aiSecurity.ts.
// Each request is verified against Supabase Auth; per-account hourly counters
// are incremented atomically in Supabase so separate Vercel instances share
// the same limit. No service-role key is used by this endpoint.
// ---------------------------------------------------------------------------

export default makeHandler(respond, '/api/ord')

async function respond(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const auth = await authenticateAiRequest(req)
  if (auth.ok === false) return json({ error: auth.message }, auth.status)
  if (PROVIDERS.length === 0) return json({ error: 'No model key is configured on the server.' }, 500)

  let body: unknown
  try { body = await req.json() } catch { return json({ error: 'Invalid JSON body.' }, 400) }
  const parsed = parseOrdInput(body)
  if (parsed.ok === false) return json({ error: parsed.error }, 400)
  const input = parsed.value

  const rate = input.action === 'story'
    ? await enforceAiRateLimit(req, auth.userId, 'story', 20)
    : await enforceAiRateLimit(req, auth.userId, 'translate', 60)
  if (rate.allowed === false) return json({ error: rate.message }, rate.status)

  const tool = input.action === 'story' ? STORY_TOOL : GLOSS_TOOL
  const props = input.action === 'story' ? STORY_PROPS : GLOSS_PROPS
  const required = input.action === 'story' ? ['title', 'paragraphs', 'en'] : ['items']
  const prompt = input.action === 'story' ? storyPrompt(input) : glossPrompt(input)
  const temperature = input.action === 'story' ? 0.8 : 0.2
  const maxTokens = input.action === 'story' ? 4096 : 6000

  const result = await firstAnswer(
    PROVIDERS.map((provider) => ({
      provider,
      call: (signal: AbortSignal) => {
        const model = modelFor(provider, PROVIDERS, MODEL_OVERRIDE)
        if (provider === 'gemini') return callGemini(prompt, GEMINI_KEY!, signal, model, props, required, temperature)
        if (provider === 'groq') return callGroq(tool, prompt, GROQ_KEY!, signal, model, { maxTokens, temperature })
        if (provider === 'mistral') return callMistral(tool, prompt, MISTRAL_KEY!, signal, model, { maxTokens, temperature })
        if (provider === 'deepseek') return callDeepSeek(tool, prompt, DEEPSEEK_KEY!, signal, model, { maxTokens, temperature })
        return callAnthropic(tool, prompt, ANTHROPIC_KEY!, signal, model, maxTokens)
      },
      read: (data: unknown) => {
        const raw = provider === 'gemini' ? readGemini(data) : provider === 'anthropic' ? readAnthropic(tool.name)(data) : readGroq(tool.name)(data)
        return raw && (input.action === 'story' ? cleanStory(raw) : cleanGloss(raw, input.langs))
      },
    })),
    UPSTREAM_TIMEOUT_MS, 'ord.ts', 'The model took too long. Try again.',
  )
  if (result.ok === false) return json({ error: result.error }, result.status)
  return json(result.value, 200)
}

export function cleanStory(raw: unknown) {
  if (!isRecord(raw)) return null
  const paragraphs = strings(raw.paragraphs, 8, 2000)
  if (!paragraphs.length) return null
  const grammar = (Array.isArray(raw.grammar) ? raw.grammar : []).filter(isRecord)
    .map((g) => ({ example: String(g.example ?? '').slice(0, 200), note: String(g.note ?? '').slice(0, 300) })).filter((g) => g.example).slice(0, 6)
  return {
    title: String(raw.title ?? '').trim().slice(0, 160), title_en: String(raw.title_en ?? '').trim().slice(0, 160),
    paragraphs, en: strings(raw.en, 8, 2000), used: strings(raw.used, 40, 120), grammar,
  }
}

export function cleanGloss(raw: unknown, langs: string[]) {
  if (!isRecord(raw) || !Array.isArray(raw.items)) return null
  const out: Record<string, { base: string; pos: string; form: string; m: Record<string, string> }> = {}
  for (const it of raw.items.filter(isRecord)) {
    const form = String(it.form ?? '').trim().toLocaleLowerCase()
    if (!form) continue
    const m: Record<string, string> = {}
    for (const x of (Array.isArray(it.meanings) ? it.meanings : []).filter(isRecord)) {
      const lang = String(x.lang ?? '')
      const text = String(x.text ?? '').trim().slice(0, 200)
      if (langs.includes(lang) && text) m[lang] = text
    }
    out[form] = { base: String(it.base ?? '').trim().slice(0, 80), pos: String(it.pos ?? '').slice(0, 12), form: String(it.note ?? '').slice(0, 120), m }
  }
  return Object.keys(out).length ? { glossary: out } : null
}

function callAnthropic(tool: ToolSpec, prompt: string, key: string, signal: AbortSignal, model: string, maxTokens: number) {
  return fetch(ANTHROPIC_URL, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    // No temperature: Claude Haiku 5.5 rejects non-default values with a 400.
    body: JSON.stringify({ model, max_tokens: maxTokens, tools: [tool], tool_choice: { type: 'tool', name: tool.name }, messages: [{ role: 'user', content: prompt }] }),
  })
}

export function readAnthropic(toolName: string) {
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

export function readGemini(data: unknown): unknown {
  const candidate = (data as { candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> }).candidates?.[0]
  const reason = candidate?.finishReason
  if (reason && reason !== 'STOP') {
    throw new Error(reason === 'MAX_TOKENS' ? 'The model ran out of room before finishing. Try again.' : 'The model declined to write this text.')
  }
  const text = (candidate?.content?.parts ?? []).filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('')
  if (!text) return null
  try { return JSON.parse(text) } catch { throw new Error('The model returned something that was not complete.') }
}
