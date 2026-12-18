// Daily practice: turns a plan (step kinds) plus the word list and the model's items into concrete steps.
// Pure: no database, no network. A step the material cannot fill becomes a plain word-recall step.
import {
  choiceOptions,
  clozeFrom,
  normalise,
  type Level,
  type MistakeType,
  type PracticeWord,
  type StepKind
} from './model'
import type { BuildResult } from './store'

export type Step =
  | { kind: 'recall'; word: PracticeWord }
  | { kind: 'choice'; word: PracticeWord; options: string[] }
  | { kind: 'cloze'; word: PracticeWord; before: string; after: string; answer: string }
  | { kind: 'dictation'; word: PracticeWord | null; sentence: string }
  | {
      kind: 'fix'
      sentence: string
      answer: string
      hint: string
      rule: string
      type: MistakeType
      topic: string
      again?: { sentence: string; answer: string; hint: string } | null
      /** True for the extra sentence given after a wrong answer (it gets no extra sentence of its own). */
      followUp?: boolean
    }
  | {
      kind: 'translate'
      source: string
      answer: string
      topic: string
      level?: Level | ''
      again?: { source: string; answer: string } | null
      followUp?: boolean
    }
  | { kind: 'lesson'; topic: string; title: string; explain: string; examples: string[] }
  | { kind: 'compose'; word: PracticeWord }
  | { kind: 'read'; title: string; body: string; q: string; answer: string; index: number; total: number }
  | { kind: 'write'; task: string; length: string; helpers: string[] }

export function buildSteps(
  kinds: readonly StepKind[],
  words: readonly PracticeWord[],
  pool: readonly PracticeWord[],
  ai: BuildResult | null,
  random: () => number
): Step[] {
  const queue = [...words]
  const examples = new Map((ai?.examples ?? []).map(e => [normalise(e.word), e.sentence]))
  const fix = [...(ai?.fix ?? [])]
  const translate = [...(ai?.translate ?? [])]
  const questions = ai?.text ? ai.text.questions.map((q, i, all) => ({ ...q, index: i, total: all.length })) : []
  let wrote = false
  let taught = false
  let fallback = 0
  const nextWord = () => queue.shift() ?? (words.length ? words[fallback++ % words.length] : null)
  const sentenceFor = (w: PracticeWord) => w.example || examples.get(normalise(w.sv)) || examples.get(w.key) || ''

  const steps: Step[] = []
  for (const kind of kinds) {
    if (kind === 'fix' && fix.length) {
      const f = fix.shift()!
      steps.push({ kind: 'fix', ...f })
      continue
    }
    if (kind === 'translate' && translate.length) {
      steps.push({ kind: 'translate', ...translate.shift()! })
      continue
    }
    if (kind === 'read' && ai?.text && questions.length) {
      const q = questions.shift()!
      steps.push({ kind: 'read', title: ai.text.title, body: ai.text.body, q: q.q, answer: q.answer, index: q.index, total: q.total })
      continue
    }
    if (kind === 'lesson') {
      if (ai?.lesson && !taught) {
        taught = true
        steps.push({ kind: 'lesson', ...ai.lesson })
      }
      continue
    }
    if (kind === 'write' && ai?.write && !wrote) {
      wrote = true
      steps.push({ kind: 'write', ...ai.write })
      continue
    }
    const w = nextWord()
    if (!w) continue
    if (kind === 'compose') {
      steps.push({ kind: 'compose', word: w })
      continue
    }
    if (kind === 'cloze' || kind === 'dictation') {
      const sentence = sentenceFor(w)
      const gap = sentence ? clozeFrom(sentence, w.sv) : null
      if (kind === 'cloze' && gap) {
        steps.push({ kind: 'cloze', word: w, ...gap })
        continue
      }
      if (kind === 'dictation' && sentence) {
        steps.push({ kind: 'dictation', word: w, sentence })
        continue
      }
    }
    if (kind === 'choice' && pool.length >= 4) {
      steps.push({ kind: 'choice', word: w, options: choiceOptions(w, pool, random) })
      continue
    }
    steps.push({ kind: 'recall', word: w })
  }
  return steps
}

/** Dictation: share of the sentence's words written right, in order-insensitive form. */
export function dictationScore(typed: string, sentence: string): number {
  const want = normalise(sentence).split(' ').filter(Boolean)
  const got = normalise(typed).split(' ').filter(Boolean)
  if (!want.length) return 0
  const left = [...got]
  let hit = 0
  for (const w of want) {
    const i = left.indexOf(w)
    if (i >= 0) {
      hit++
      left.splice(i, 1)
    }
  }
  return hit / Math.max(want.length, got.length)
}

/** Vocabulary mode: each word three times in a row, recall, gap sentence, own sentence (the last needs the model). */
export function vocabSteps(words: readonly PracticeWord[], ai: BuildResult | null): Step[] {
  const examples = new Map((ai?.examples ?? []).map(e => [normalise(e.word), e.sentence]))
  const steps: Step[] = []
  for (const w of words.slice(0, 5)) {
    steps.push({ kind: 'recall', word: w })
    const sentence = w.example || examples.get(normalise(w.sv)) || examples.get(w.key) || ''
    const gap = sentence ? clozeFrom(sentence, w.sv) : null
    if (gap) steps.push({ kind: 'cloze', word: w, ...gap })
    if (ai) steps.push({ kind: 'compose', word: w })
  }
  return steps
}

/** The extra step after a wrong rule answer: the same rule in a fresh sentence, right after the current step. */
export function followUpOf(step: Step): Step | null {
  if (step.kind === 'fix' && step.again && !step.followUp)
    return { kind: 'fix', ...step.again, rule: step.rule, type: step.type, topic: step.topic, again: null, followUp: true }
  if (step.kind === 'translate' && step.again && !step.followUp && !step.level)
    return { kind: 'translate', ...step.again, topic: step.topic, again: null, followUp: true }
  return null
}
