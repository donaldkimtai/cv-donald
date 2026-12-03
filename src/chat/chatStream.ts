// Talks to /api/chat and reads its event stream. No React here, so it can be tested on its own.
export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export type ChatErrorKind = 'unavailable' | 'rate-limited'

export class ChatError extends Error {
  kind: ChatErrorKind
  constructor(kind: ChatErrorKind) {
    super(kind)
    this.kind = kind
  }
}

interface Options {
  fetcher?: typeof fetch
  /** Give up after this long with nothing arriving: a stalled model must not spin forever. */
  idleMs?: number
}

/** Calls `onText` with the whole reply so far each time it changes. Throws `ChatError`. */
export async function streamChat(
  messages: ChatMessage[],
  onText: (reply: string) => void,
  { fetcher = (...args) => fetch(...args), idleMs = 30_000 }: Options = {},
): Promise<void> {
  const controller = new AbortController()
  let timer = setTimeout(() => controller.abort(), idleMs)
  let reply = ''

  try {
    const response = await fetcher('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal: controller.signal,
    })
    if (response.status === 429) throw new ChatError('rate-limited')
    if (!response.ok || !response.body) throw new ChatError('unavailable')

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      clearTimeout(timer)
      timer = setTimeout(() => controller.abort(), idleMs)
      buffer += decoder.decode(value, { stream: true })

      const events = buffer.split('\n\n')
      buffer = events.pop() ?? ''

      for (const block of events) {
        if (block.startsWith('event: error')) throw new ChatError('unavailable')
        if (!block.startsWith('data: ')) continue
        const raw = block.slice('data: '.length)
        if (raw === '[DONE]') continue
        const payload = JSON.parse(raw) as { delta?: string; replace?: string }
        if (typeof payload.replace === 'string') {
          reply = payload.replace // server withdrew the reply (e.g. prompt-leak guard)
        } else if (typeof payload.delta === 'string') {
          reply += payload.delta
        } else {
          continue
        }
        onText(reply)
      }
    }
    if (!reply) throw new ChatError('unavailable')
  } catch (err) {
    throw err instanceof ChatError ? err : new ChatError('unavailable')
  } finally {
    clearTimeout(timer)
  }
}
