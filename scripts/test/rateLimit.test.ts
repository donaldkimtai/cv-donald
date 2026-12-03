import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { clientKey, createRateLimiter } from '../../api/_lib/rateLimit'
import chat from '../../api/chat'

test('allows 10 per window then refuses, then recovers', () => {
  const allow = createRateLimiter(10, 600_000)
  for (let i = 0; i < 10; i++) assert.equal(allow('ip', 0), true)
  assert.equal(allow('ip', 1), false)
  assert.equal(allow('other', 1), true)
  assert.equal(allow('ip', 600_001), true)
})

test('x-real-ip wins, then the first forwarded address; missing headers share one bucket', () => {
  assert.equal(clientKey(new Headers({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' })), '1.1.1.1')
  assert.equal(clientKey(new Headers({ 'x-forwarded-for': '2.2.2.2, 3.3.3.3' })), '2.2.2.2')
  assert.equal(clientKey(new Headers()), 'unknown')
})

test('the endpoint answers 429 once a visitor is over the limit', async () => {
  // No API key, so allowed requests fail inside the stream without ever reaching a model.
  delete process.env.GEMINI_API_KEY
  const post = () =>
    chat.fetch(
      new Request('http://localhost/api/chat', {
        method: 'POST',
        headers: { 'x-real-ip': '9.9.9.9' },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }),
      }),
    )
  for (let i = 0; i < 10; i++) {
    const res = await post()
    assert.equal(res.status, 200)
    await res.text()
  }
  assert.equal((await post()).status, 429)
})
