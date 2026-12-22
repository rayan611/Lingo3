import { LANGS, type Lang } from '../db/langs'
import { wordIn, type SeedRow } from '../seed/catalogue'

/**
 * The first few minutes: the try-out on the front page and the set-up after signing in.
 *
 * Pure logic only, and no Dexie: the front page must not open the App's database, and the checks run it in Node.
 */

export const DEMO_LENGTH = 6
const OPTIONS = 4

export interface DemoQuestion {
  /** The word shown, and the language it is in. */
  prompt: string
  promptLang: Lang
  /** The language the options are in. */
  answerLang: Lang
  options: string[]
  answer: number
}

export type StartLevel = 'new' | 'some' | 'own'

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const same = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase()

/**
 * Six multiple-choice questions from a shipped pack. The first ask for the meaning, the rest for the word itself,
 * which is harder. Wrong options are the same part of speech when the pack has enough of them.
 */
export function buildDemo(
  rows: readonly SeedRow[],
  native: Lang,
  target: Lang,
  random: () => number = Math.random,
): DemoQuestion[] {
  // A word spelled the same in both languages gives its own answer away.
  const usable = shuffle(rows, random).filter((r) => {
    const a = wordIn(r, native)
    const b = wordIn(r, target)
    return a && b && !same(a, b)
  })
  const out: DemoQuestion[] = []
  for (const row of usable) {
    if (out.length === DEMO_LENGTH) break
    const forward = out.length < DEMO_LENGTH / 2
    const promptLang = forward ? target : native
    const answerLang = forward ? native : target
    const prompt = wordIn(row, promptLang)!
    const right = wordIn(row, answerLang)!
    const wrong: string[] = []
    const others = [...usable.filter((r) => r[1] === row[1]), ...usable]
    for (const other of others) {
      if (wrong.length === OPTIONS - 1) break
      const text = wordIn(other, answerLang)!
      // Two rows can share a word in one language (ja/ja, sie/sie): both would then be right.
      if (same(wordIn(other, promptLang)!, prompt) || [right, ...wrong].some((w) => same(w, text))) continue
      wrong.push(text)
    }
    if (wrong.length < OPTIONS - 1) continue
    const options = shuffle([right, ...wrong], random)
    out.push({ prompt, promptLang, answerLang, options, answer: options.indexOf(right) })
  }
  return out
}

/** A suggestion only; the set-up lets the learner choose another. */
export const levelFromScore = (correct: number): StartLevel => (correct >= DEMO_LENGTH - 1 ? 'some' : 'new')

/** Which shipped packs a starting point gets. There is none above A2, so "own" adds nothing. */
export const PACKS_FOR: Record<StartLevel, readonly string[]> = {
  new: ['a1'],
  some: ['a2'],
  own: [],
}

/** New words a day. The middle one is preselected. */
export const DAILY_GOALS = [5, 10, 20] as const

// --- handing the try-out's answers to the set-up, on this device only -------

const HANDOFF_KEY = 'lingo3.firstRun'

export interface Handoff {
  native: Lang
  target: Lang
  level: StartLevel
}

const isLang = (x: unknown): x is Lang => (LANGS as readonly unknown[]).includes(x)

export function parseHandoff(raw: string | null): Handoff | null {
  try {
    const x = JSON.parse(raw ?? 'null') as Partial<Handoff> | null
    if (!x || !isLang(x.native) || !isLang(x.target) || x.native === x.target) return null
    return { native: x.native, target: x.target, level: x.level && x.level in PACKS_FOR ? x.level : 'new' }
  } catch {
    return null
  }
}

export function saveHandoff(value: Handoff) {
  try {
    localStorage.setItem(HANDOFF_KEY, JSON.stringify(value))
  } catch {
    /* storage blocked: the set-up asks instead */
  }
}

export function readHandoff(): Handoff | null {
  try {
    return parseHandoff(localStorage.getItem(HANDOFF_KEY))
  } catch {
    return null
  }
}

const doneKey = (userId: string | null) => 'lingo3.setupDone.' + (userId ?? 'local')

/** Finished or skipped on this device. An account with words is never asked, whatever this says. */
export function setupDone(userId: string | null): boolean {
  try {
    return localStorage.getItem(doneKey(userId)) === '1'
  } catch {
    return false
  }
}

export function markSetupDone(userId: string | null) {
  try {
    localStorage.setItem(doneKey(userId), '1')
    localStorage.removeItem(HANDOFF_KEY)
  } catch {
    /* asked again next time, which costs one press on Skip */
  }
}
