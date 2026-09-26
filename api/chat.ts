import { streamText, isStepCount } from 'ai'
import { buildSystemPrompt } from './_lib/systemPrompt'
import { getModel, type ChatMessage } from './_lib/llm'
import { createSearchProfileTool } from './_lib/tools'

const MAX_MESSAGE_LENGTH = 2000
// Caps model <-> tool round trips per request. Each extra step is another paid
// Gemini call, so this is the cost/loop ceiling if a prompt tries to make the
// model call the tool forever.
const MAX_STEPS = 3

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

async function handler(req: Request): Promise<Response> {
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

  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (frame: string) => controller.enqueue(encoder.encode(frame))
      let emittedText = false

      try {
        const result = streamText({
          model: getModel(),
          instructions: buildSystemPrompt(),
          messages,
          tools: { searchProfile: createSearchProfileTool() },
          stopWhen: isStepCount(MAX_STEPS),
          // isStepCount alone counts the answer as a step too: 3 tool-calling steps
          // would end the request with no answer. On the final step we take the tools
          // away, so the model must write a reply from what it already gathered.
          prepareStep: ({ stepNumber }) =>
            stepNumber >= MAX_STEPS - 1 ? { toolChoice: 'none' } : undefined,
          abortSignal: req.signal,
          // Provider failures (quota, 503, network) arrive as stream events, not exceptions.
          // Handling them here keeps the SDK from falling back to its default error dump.
          onError: ({ error }) => {
            console.error('[chat] model stream error:', error instanceof Error ? error.message.slice(0, 200) : error)
          },
        })

        // fullStream (not textStream): provider errors arrive as events, not exceptions.
        // Don't throw out of the loop when one arrives: leaving a for-await early cancels
        // the stream mid-flush. Record it, let the stream finish on its own, then report.
        let streamError: unknown
        for await (const part of result.fullStream) {
          if (part.type === 'text-delta') {
            emittedText = true
            send(`data: ${JSON.stringify({ delta: part.text })}\n\n`)
          } else if (part.type === 'tool-call') {
            console.log('[chat] tool-call', part.toolName, JSON.stringify(part.input))
          } else if (part.type === 'error') {
            streamError = part.error
          }
        }

        if (streamError) {
          throw streamError instanceof Error ? streamError : new Error(String(streamError))
        }
        if (!emittedText) throw new Error('The model returned no text')
        send('data: [DONE]\n\n')
      } catch (err) {
        // Full detail stays in server logs. Provider error text carries quota ids, model
        // names and doc links — visitors get a generic message (information disclosure).
        console.error('[chat] request failed:', err instanceof Error ? err.message.slice(0, 300) : err)
        send(`event: error\ndata: ${JSON.stringify({ message: 'The assistant is unavailable right now.' })}\n\n`)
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

// Web-standard handler form. Runtime is Node.js (no `runtime: 'edge'` config): the AI SDK's
// stream pipeline crashed the process on provider errors inside the local Edge sandbox.
export default { fetch: handler }
