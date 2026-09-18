import { buildSystemPrompt } from './_lib/systemPrompt'
import { streamGeminiText, type ChatMessage } from './_lib/llm'

export const config = { runtime: 'edge' }

const MAX_MESSAGE_LENGTH = 2000

function isValidMessages(value: unknown): value is ChatMessage[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string',
    )
  )
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return new Response('Invalid JSON body', { status: 400 })
  }

  const messages = (body as { messages?: unknown })?.messages
  if (!isValidMessages(messages)) {
    return new Response('messages must be a non-empty array of { role, content }', {
      status: 400,
    })
  }

  const lastMessage = messages[messages.length - 1]
  if (lastMessage.content.trim().length === 0) {
    return new Response('Last message must have non-empty content', { status: 400 })
  }
  if (lastMessage.content.length > MAX_MESSAGE_LENGTH) {
    return new Response(`Message too long (max ${MAX_MESSAGE_LENGTH} characters)`, {
      status: 400,
    })
  }

  const systemPrompt = buildSystemPrompt()
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const textChunk of streamGeminiText(messages, systemPrompt)) {
          const frame = `data: ${JSON.stringify({ delta: textChunk })}\n\n`
          controller.enqueue(encoder.encode(frame))
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        controller.enqueue(
          encoder.encode(`event: error\ndata: ${JSON.stringify({ message })}\n\n`),
        )
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  })
}
