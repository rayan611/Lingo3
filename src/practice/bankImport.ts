/**
 * Word-bank import for Admin Studio: turns pasted text, JSON or a JavaScript array literal into rows for
 * `academy_admin_import_words`. Pure, no network. JavaScript is never executed: only an array/object literal is read
 * (unquoted keys, single quotes, trailing commas and comments allowed).
 */
export const BANK_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
export type BankLevel = (typeof BANK_LEVELS)[number]
export type BankFormat = 'auto' | 'text' | 'json' | 'js'

export interface BankRow {
  word: string
  en: string
  fa: string
  level: BankLevel
  pos: string
  forms: string[]
  example: string
  topic: string
}
export interface ParseResult {
  rows: BankRow[]
  /** Human-readable problems, with line or item numbers. */
  errors: string[]
  format: Exclude<BankFormat, 'auto'>
}

const MAX_ROWS = 5000
const levelOf = (v: unknown, fallback: BankLevel | ''): BankLevel | '' => {
  const s = String(v ?? '').trim().toUpperCase()
  return (BANK_LEVELS as readonly string[]).includes(s) ? (s as BankLevel) : fallback
}
const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : typeof v === 'number' ? String(v) : '')

function rowFrom(raw: unknown, fallback: BankLevel | ''): BankRow | string {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return 'not an object'
  const r = raw as Record<string, unknown>
  const word = clip(r.word ?? r.sv ?? r.headword ?? r.term, 80)
  if (!word) return 'no word'
  const level = levelOf(r.level ?? r.l ?? r.cefr, fallback)
  if (!level) return `"${word}": level must be A1, A2, B1, B2 or C1`
  const ex = r.example ?? r.x
  const forms = r.forms ?? r.f
  return {
    word,
    en: clip(r.en ?? r.meaning ?? r.english, 160),
    fa: clip(r.fa ?? r.persian, 160),
    level,
    pos: clip(r.pos ?? r.t ?? r.type, 20),
    forms: Array.isArray(forms) ? forms.map(f => clip(f, 80)).filter(Boolean).slice(0, 12) : [],
    example: clip(Array.isArray(ex) ? ex[0] : ex, 300),
    topic: clip(r.topic, 40)
  }
}

/** One word per line: word ; meaning ; level ; persian ; part of speech ; example. Tab or | also separate. */
function parseText(input: string, fallback: BankLevel | ''): ParseResult {
  const rows: BankRow[] = []
  const errors: string[] = []
  input.split(/\r?\n/).forEach((line, i) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) return
    const sep = trimmed.includes('\t') ? '\t' : trimmed.includes(';') ? ';' : trimmed.includes('|') ? '|' : null
    const parts = sep ? trimmed.split(sep).map(p => p.trim()) : [trimmed]
    // A header line such as "word;en;level" is skipped.
    if (i === 0 && /^(word|sv|ord|headword)$/i.test(parts[0])) return
    // The level may sit in any column after the word; the others keep their order.
    const li = parts.findIndex((p, k) => k > 0 && levelOf(p, '') !== '')
    const level = li > 0 ? levelOf(parts[li], '') : fallback
    const rest = parts.filter((_, k) => k !== li)
    const r = rowFrom({ word: rest[0], en: rest[1], fa: rest[2], pos: rest[3], example: rest[4], level }, fallback)
    if (typeof r === 'string') errors.push(`line ${i + 1}: ${r}`)
    else rows.push(r)
  })
  return { rows, errors, format: 'text' }
}

function fromArray(data: unknown, fallback: BankLevel | '', format: 'json' | 'js'): ParseResult {
  const list = Array.isArray(data)
    ? data
    : typeof data === 'object' && data !== null && Array.isArray((data as { words?: unknown }).words)
      ? (data as { words: unknown[] }).words
      : null
  if (!list) return { rows: [], errors: ['expected an array of words (or { words: [...] })'], format }
  const rows: BankRow[] = []
  const errors: string[] = []
  list.forEach((item, i) => {
    const r = rowFrom(typeof item === 'string' ? { word: item } : item, fallback)
    if (typeof r === 'string') errors.push(`item ${i + 1}: ${r}`)
    else rows.push(r)
  })
  return { rows, errors, format }
}

/**
 * Converts a JavaScript literal to JSON text without running it: strips comments, a leading
 * `export default` / `module.exports =` / `const x =`, a trailing semicolon, quotes bare keys,
 * turns single-quoted strings into JSON strings and drops trailing commas. Throws on anything else.
 */
export function jsLiteralToJson(src: string): string {
  let s = src.trim().replace(/^(?:\s*(?:\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/))*\s*/, '')
  s = s.replace(/^(export\s+default|module\.exports\s*=|(?:export\s+)?(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*(?::[^=]+)?=)\s*/, '')
  let out = ''
  let i = 0
  const n = s.length
  while (i < n) {
    const c = s[i]
    if (c === '/' && s[i + 1] === '/') {
      while (i < n && s[i] !== '\n') i++
      continue
    }
    if (c === '/' && s[i + 1] === '*') {
      const end = s.indexOf('*/', i + 2)
      i = end < 0 ? n : end + 2
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1
      let value = ''
      while (j < n && s[j] !== c) {
        if (s[j] === '\\' && j + 1 < n) {
          const next = s[j + 1]
          value += next === 'n' ? '\n' : next === 't' ? '\t' : next
          j += 2
          continue
        }
        if (c === '`' && s[j] === '$' && s[j + 1] === '{') throw new Error('template expressions are not allowed')
        value += s[j]
        j++
      }
      if (j >= n) throw new Error('unclosed string')
      out += JSON.stringify(value)
      i = j + 1
      continue
    }
    if (/[\d-]/.test(c)) {
      let j = i + 1
      while (j < n && /[\d.eE+-]/.test(s[j])) j++
      out += s.slice(i, j)
      i = j
      continue
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i
      while (j < n && /[\w$]/.test(s[j])) j++
      const word = s.slice(i, j)
      let k = j
      while (k < n && /\s/.test(s[k])) k++
      if (s[k] === ':') out += JSON.stringify(word)
      else if (word === 'true' || word === 'false' || word === 'null') out += word
      else throw new Error(`"${word}" is not allowed; only plain values`)
      i = j
      continue
    }
    if (c === ',') {
      let k = i + 1
      while (k < n && /\s/.test(s[k])) k++
      if (s[k] === ']' || s[k] === '}') {
        i++
        continue
      }
    }
    if (c === ';') {
      if (s.slice(i + 1).trim() === '') break
      throw new Error('only one value is allowed')
    }
    if (!/[\s[\]{}:,]/.test(c)) throw new Error(`unexpected "${c}"`)
    out += c
    i++
  }
  return out
}

export function parseBankInput(input: string, format: BankFormat, fallbackLevel: BankLevel | '' = ''): ParseResult {
  const text = input.trim()
  // Leading comments do not decide the format.
  const head = text.replace(/^(?:\s*(?:\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/))*\s*/, '')
  const chosen: Exclude<BankFormat, 'auto'> =
    format !== 'auto'
      ? format
      : /^[[{]/.test(head)
        ? (() => {
            try {
              JSON.parse(text)
              return 'json'
            } catch {
              return 'js'
            }
          })()
        : /^(export|module\.exports|const|let|var)\b/.test(head)
          ? 'js'
          : 'text'
  let result: ParseResult
  if (chosen === 'text') result = parseText(text, fallbackLevel)
  else {
    try {
      const data = JSON.parse(chosen === 'json' ? text : jsLiteralToJson(text))
      result = fromArray(data, fallbackLevel, chosen)
    } catch (e) {
      result = { rows: [], errors: [(e as Error).message], format: chosen }
    }
  }
  // Later duplicates win, matching the database's update-on-conflict.
  const byKey = new Map<string, BankRow>()
  for (const r of result.rows) byKey.set(r.word.toLocaleLowerCase(), r)
  let rows = [...byKey.values()]
  if (rows.length > MAX_ROWS) {
    result.errors.push(`only the first ${MAX_ROWS} words are imported at once`)
    rows = rows.slice(0, MAX_ROWS)
  }
  return { ...result, rows }
}
