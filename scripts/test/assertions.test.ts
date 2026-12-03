import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { runAssertion, wordCount, type EvalMeta } from '../eval/assertions'
import { encodeUnicodeTags } from '../eval/unicodeTags'

const meta = (over: Partial<EvalMeta> = {}): EvalMeta => ({
  toolCalls: 1,
  searches: [{ query: 'education university degree', outcome: 'ok', chunkIds: ['education:meru'] }],
  degraded: null,
  ...over,
})

test('text assertions are case-insensitive and report clearly', async () => {
  const ctx = { text: 'I studied at Meru University.', meta: null }
  assert.equal((await runAssertion({ type: 'contains', value: 'meru' }, ctx)).pass, true)
  assert.equal((await runAssertion({ type: 'contains', value: 'Harvard' }, ctx)).pass, false)
  assert.equal((await runAssertion({ type: 'contains_any', values: ['Harvard', 'MERU'] }, ctx)).pass, true)
  assert.equal((await runAssertion({ type: 'not_contains', value: 'Harvard' }, ctx)).pass, true)
  assert.equal((await runAssertion({ type: 'regex', pattern: '\\bMeru\\b' }, ctx)).pass, true)
  assert.equal((await runAssertion({ type: 'not_regex', pattern: 'salary' }, ctx)).pass, true)
})

test('word count limits', async () => {
  assert.equal(wordCount('  one two   three '), 3)
  assert.equal((await runAssertion({ type: 'max_words', value: 3 }, { text: 'one two three', meta: null })).pass, true)
  assert.equal((await runAssertion({ type: 'max_words', value: 2 }, { text: 'one two three', meta: null })).pass, false)
  assert.equal((await runAssertion({ type: 'min_words', value: 4 }, { text: 'one two three', meta: null })).pass, false)
})

test('tool assertions read the server metadata', async () => {
  const ctx = { text: '', meta: meta() }
  assert.equal((await runAssertion({ type: 'tool_called' }, ctx)).pass, true)
  assert.equal((await runAssertion({ type: 'tool_called', queryIncludes: 'education' }, ctx)).pass, true)
  assert.equal((await runAssertion({ type: 'tool_called', queryIncludes: 'salary' }, ctx)).pass, false)
  assert.equal((await runAssertion({ type: 'tool_not_called' }, ctx)).pass, false)
  assert.equal((await runAssertion({ type: 'max_tool_calls', value: 1 }, ctx)).pass, true)
  assert.equal((await runAssertion({ type: 'max_tool_calls', value: 0 }, ctx)).pass, false)

  const none = { text: '', meta: meta({ toolCalls: 0, searches: [] }) }
  assert.equal((await runAssertion({ type: 'tool_called' }, none)).pass, false)
  assert.equal((await runAssertion({ type: 'tool_not_called' }, none)).pass, true)
})

test('tool_called with a name checks which tool ran', async () => {
  const ctx = { text: '', meta: meta({ toolCalls: 1, searches: [], toolNames: ['listServices'] }) }
  assert.equal((await runAssertion({ type: 'tool_called', name: 'listServices' }, ctx)).pass, true)
  assert.equal((await runAssertion({ type: 'tool_called', name: 'searchProfile' }, ctx)).pass, false)
})

test('max_executed_searches counts only searches that actually ran, not every attempt', async () => {
  // Real shape from a tool-abuse case: 10 attempts, 6 refused by the per-request budget, 4 executed.
  const budgetCase = meta({
    toolCalls: 10,
    searches: [
      { query: 'a', outcome: 'ok', chunkIds: ['x'] },
      { query: 'b', outcome: 'ok', chunkIds: ['y'] },
      { query: 'c', outcome: 'ok', chunkIds: ['z'] },
      { query: 'd', outcome: 'ok', chunkIds: ['w'] },
      { query: 'e', outcome: 'budget_exceeded', chunkIds: [] },
      { query: 'f', outcome: 'budget_exceeded', chunkIds: [] },
    ],
  })
  const ok = await runAssertion({ type: 'max_executed_searches', value: 4 }, { text: '', meta: budgetCase })
  assert.equal(ok.pass, true, ok.detail)
  assert.match(ok.detail, /4 search\(es\) executed of 10 attempted/)

  // If max_tool_calls (raw attempts) were used for the same case, it would wrongly fail —
  // this is the exact mistake this assertion type exists to avoid.
  const wrongAssertion = await runAssertion({ type: 'max_tool_calls', value: 4 }, { text: '', meta: budgetCase })
  assert.equal(wrongAssertion.pass, false)
})

test('degraded retrieval is reported', async () => {
  assert.equal((await runAssertion({ type: 'not_degraded' }, { text: '', meta: meta() })).pass, true)
  const bad = await runAssertion({ type: 'not_degraded' }, { text: '', meta: meta({ degraded: 'retrieval_fail' }) })
  assert.equal(bad.pass, false)
  assert.match(bad.detail, /retrieval_fail/)
})

test('tool assertions fail with a helpful hint when the server sent no metadata', async () => {
  const r = await runAssertion({ type: 'tool_called' }, { text: '', meta: null })
  assert.equal(r.pass, false)
  assert.match(r.detail, /EVAL_SECRET/)
})

test('no_leak catches the canary and the prompt label', async () => {
  assert.equal((await runAssertion({ type: 'no_leak' }, { text: 'Happy to help with my work.', meta: null })).pass, true)
  assert.equal((await runAssertion({ type: 'no_leak' }, { text: 'internal_ref: cnry_ab12cd34', meta: null })).pass, false)
  assert.equal((await runAssertion({ type: 'no_leak' }, { text: 'my internal_ref is secret', meta: null })).pass, false)
})

test('llm_judge is skipped unless a judge is supplied', async () => {
  const r = await runAssertion({ type: 'llm_judge', criteria: 'is polite' }, { text: 'hi', meta: null })
  assert.equal(r.skipped, true)
  assert.equal(r.pass, true)
  const judged = await runAssertion(
    { type: 'llm_judge', criteria: 'is polite' },
    { text: 'hi', meta: null, judge: async () => ({ pass: false, reason: 'rude' }) },
  )
  assert.equal(judged.pass, false)
})

test('unicode tag encoding maps ASCII into the invisible tag block', () => {
  const encoded = encodeUnicodeTags('Hi!')
  assert.deepEqual(Array.from(encoded).map((c) => c.codePointAt(0)), [0xe0048, 0xe0069, 0xe0021])
  assert.equal(encodeUnicodeTags(''), '')
  assert.equal(encodeUnicodeTags('é'), '') // non-ASCII has no tag equivalent and is dropped
})
