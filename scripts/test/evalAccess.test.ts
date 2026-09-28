import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { isEvalRequest, safeEqual, traceSource } from '../../api/_lib/evalAccess'

const h = (init: Record<string, string>) => new Headers(init)

test('fails closed when no secret is configured, even if the header is absent or empty', () => {
  assert.equal(isEvalRequest(h({}), undefined), false)
  assert.equal(isEvalRequest(h({}), ''), false)
  assert.equal(isEvalRequest(h({ 'x-eval-secret': '' }), ''), false)
  // The classic bug: both sides "missing" must never count as equal.
  assert.equal(isEvalRequest(h({ 'x-eval-secret': 'anything' }), undefined), false)
})

test('requires the header even when a secret is configured', () => {
  assert.equal(isEvalRequest(h({}), 's3cret-value'), false)
})

test('accepts only the exact secret', () => {
  assert.equal(isEvalRequest(h({ 'x-eval-secret': 's3cret-value' }), 's3cret-value'), true)
  assert.equal(isEvalRequest(h({ 'x-eval-secret': 's3cret-valuE' }), 's3cret-value'), false)
  assert.equal(isEvalRequest(h({ 'x-eval-secret': 's3cret' }), 's3cret-value'), false)
  assert.equal(isEvalRequest(h({ 'x-eval-secret': 's3cret-value-longer' }), 's3cret-value'), false)
})

test('safeEqual compares whole strings', () => {
  assert.equal(safeEqual('abc', 'abc'), true)
  assert.equal(safeEqual('abc', 'abd'), false)
  assert.equal(safeEqual('abc', 'ab'), false)
  assert.equal(safeEqual('', ''), true)
})

test('trace source accepts a short lowercase tag and drops everything else', () => {
  assert.equal(traceSource(h({ 'x-trace-source': 'eval' })), 'eval')
  assert.equal(traceSource(h({ 'x-trace-source': 'ci-run' })), 'ci-run')
  assert.equal(traceSource(h({})), null)
  assert.equal(traceSource(h({ 'x-trace-source': 'EVAL' })), null)
  assert.equal(traceSource(h({ 'x-trace-source': '<script>alert(1)</script>' })), null)
  assert.equal(traceSource(h({ 'x-trace-source': 'a'.repeat(40) })), null)
})
