import assert from 'node:assert/strict'
import { LANGS } from '../src/db/langs'
import { a1Pack } from '../src/seed/packs/a1'
import { a2Pack } from '../src/seed/packs/a2'
import { wordIn } from '../src/seed/catalogue'
import { DEMO_LENGTH, PACKS_FOR, buildDemo, levelFromScore, parseHandoff } from '../src/onboarding/firstRun'
import { addDays, lastWeek, streakOf } from '../src/lib/today'

/** Repeatable randomness, so a failure can be reproduced. */
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

let quizzes = 0
for (const native of ['en', 'sv', 'fa', 'de'] as const)
  for (const target of LANGS) {
    if (native === target) continue
    for (let seed = 1; seed <= 25; seed++) {
      const quiz = buildDemo(a1Pack.rows, native, target, seeded(seed * 7919))
      quizzes++
      assert.equal(quiz.length, DEMO_LENGTH, `${native}-${target}: six questions`)
      for (const q of quiz) {
        assert.equal(q.options.length, 4)
        assert.equal(new Set(q.options.map(o => o.toLocaleLowerCase())).size, 4, `options differ: ${q.prompt}`)
        // exactly one option is a correct translation of the prompt, whichever row it comes from
        const right = q.options.filter(o =>
          a1Pack.rows.some(r => wordIn(r, q.promptLang)?.toLocaleLowerCase() === q.prompt.toLocaleLowerCase() && wordIn(r, q.answerLang) === o)
        )
        assert.deepEqual(right, [q.options[q.answer]], `one right answer: ${native}-${target} ${q.prompt}`)
      }
    }
  }

assert.equal(levelFromScore(0), 'new')
assert.equal(levelFromScore(DEMO_LENGTH), 'some')
const packs = [a1Pack.id, a2Pack.id]
for (const ids of Object.values(PACKS_FOR)) for (const id of ids) assert.ok(packs.includes(id), `pack ${id} exists`)
for (const p of [a1Pack, a2Pack]) assert.equal(p.rows.length, 100, 'the set-up promises 100 words')

assert.deepEqual(parseHandoff('{"native":"fa","target":"sv","level":"some"}'), { native: 'fa', target: 'sv', level: 'some' })
assert.equal(parseHandoff('{"native":"fa","target":"sv","level":"x"}')?.level, 'new')
for (const bad of [null, '', '{', '1', '{"native":"sv","target":"sv"}', '{"native":"xx","target":"sv"}']) assert.equal(parseHandoff(bad), null)

const t = '2026-03-30' // the day after Sweden's clocks change
const run = new Set([t, '2026-03-29', '2026-03-28', '2026-03-26'])
assert.equal(streakOf(run, t), 3)
assert.equal(streakOf(run, '2026-03-31'), 3, 'today not done yet keeps the streak')
assert.equal(streakOf(run, '2026-04-01'), 0, 'a whole missed day ends it')
assert.equal(streakOf(new Set(), t), 0)
assert.equal(addDays('2026-12-31', 1), '2027-01-01')
assert.deepEqual(lastWeek(run, t).map(d => d.done), [false, false, true, false, true, true, true])
console.log(`First run: ${quizzes} try-outs with one right answer each, hand-off, packs, streak and week pass.`)
