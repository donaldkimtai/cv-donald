import { buildSystemPrompt, buildFallbackSystemPrompt } from './_lib/systemPrompt'
import { streamGeminiText, type ChatMessage } from './_lib/llm'
import { retrieveContext } from './_lib/retrieval'

export const config = { runtime: 'edge' }

const MAX_MESSAGE_LENGTH = 2000
const RETRIEVAL_TIMEOUT_MS = 3000

/**
 * Retrieval adds two new network calls (Gemini embed + Supabase RPC) to a
 * request path that didn't have them in Phase 1. If either is slow or down,
 * "briefly less-targeted answer" beats "widget shows an error because
 * Supabase hiccupped" — so on timeout/error we fall back to Phase 1's
 * full-CV-dump prompt instead of failing the request. Logged server-side
 * only (Vercel function logs), never surfaced to the visitor.
 */
async function getSystemPrompt(userMessage: string): Promise<string> {
  try {
    const chunks = await Promise.race([
      retrieveContext(userMessage),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Retrieval timed out')), RETRIEVAL_TIMEOUT_MS),
      ),
    ])
    return buildSystemPrompt(chunks)
  } catch (err) {
    console.error('[chat] retrieval failed, falling back to full profile prompt:', err)
    return buildFallbackSystemPrompt()
  }
}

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

  const systemPrompt = await getSystemPrompt(lastMessage.content)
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
