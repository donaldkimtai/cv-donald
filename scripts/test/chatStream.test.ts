import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { ChatError, streamChat } from '../../src/chat/chatStream'

const messages = [{ role: 'user' as const, content: 'hi' }]
const sse = (body: string, status = 200) => async () => new Response(body, { status })

async function run(fetcher: typeof fetch, idleMs = 1000) {
  const seen: string[] = []
  await streamChat(messages, (t) => seen.push(t), { fetcher, idleMs })
  return seen
}
const kind = (expected: ChatError['kind']) => (err: unknown) => err instanceof ChatError && err.kind === expected

test('appends deltas and honours a server replacement', async () => {
  const body = 'data: {"delta":"a"}\n\ndata: {"delta":"b"}\n\ndata: {"replace":"c"}\n\ndata: [DONE]\n\n'
  assert.deepEqual(await run(sse(body)), ['a', 'ab', 'c'])
})

test('429 means rate limited; other failures mean unavailable', async () => {
  await assert.rejects(run(sse('', 429)), kind('rate-limited'))
  await assert.rejects(run(sse('', 500)), kind('unavailable'))
  await assert.rejects(run(sse('event: error\ndata: {"message":"x"}\n\n')), kind('unavailable'))
  await assert.rejects(run(async () => { throw new TypeError('offline') }), kind('unavailable'))
})

test('a reply with no text at all counts as unavailable', async () => {
  await assert.rejects(run(sse('data: [DONE]\n\n')), kind('unavailable'))
})

test('gives up when the server goes silent', async () => {
  const stalled: typeof fetch = async (_url, init) =>
    new Response(
      new ReadableStream({
        start(controller) {
          init?.signal?.addEventListener('abort', () => controller.error(new Error('aborted')))
        },
      }),
    )
  await assert.rejects(run(stalled, 20), kind('unavailable'))
})
