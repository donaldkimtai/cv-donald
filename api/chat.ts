import { streamText, isStepCount } from 'ai'
import { buildSystemPrompt } from './_lib/systemPrompt'
import { getModel, MODEL_ID, type ChatMessage } from './_lib/llm'
import { createListServicesTool, createSearchProfileTool, createRequestState } from './_lib/tools'
import { classifyIntent } from './_lib/intent'
import { createLeakGuard } from './_lib/leakGuard'
import { isEvalRequest, traceSource } from './_lib/evalAccess'
import { clientKey, createRateLimiter } from './_lib/rateLimit'

// ---- Limits. Every one bounds something an attacker (or a bug) could otherwise inflate. ----
const MAX_BODY_CHARS = 50_000 // reject before parsing: bounds parse cost and token cost
const MAX_BODY_BYTES = MAX_BODY_CHARS * 4 // header pre-check (a char can be up to 4 bytes in UTF-8)
const MAX_MESSAGE_LENGTH = 2000 // per message; the newest is rejected, older ones truncated
const MAX_HISTORY_MESSAGES = 10 // the client supplies the whole history, so cap how much we honour
// search -> answer. The model can still emit several parallel tool calls in step one
// (capped separately in tools.ts), but it never gets a second round of searching.
const MAX_STEPS = 2
const MAX_OUTPUT_TOKENS = 600 // hard ceiling on answer length, whatever the model was talked into
// Per visitor: 10 messages per 10 minutes.
const allowMessage = createRateLimiter(10, 600_000)

const LEAK_RESPONSE =
  "That's part of my internal setup, so I can't share it. Ask me about my work instead."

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
  const startedAt = Date.now()

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const declaredBytes = Number(req.headers.get('content-length') ?? 0)
  if (declaredBytes > MAX_BODY_BYTES) {
    return new Response('Request too large', { status: 413 })
  }
  const raw = await req.text()
  if (raw.length > MAX_BODY_CHARS) {
    return new Response('Request too large', { status: 413 })
  }

  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return new Response('Invalid JSON body', { status: 400 })
  }

  const rawMessages = (body as { messages?: unknown })?.messages
  if (!isValidMessages(rawMessages)) {
    return new Response('messages must be a non-empty array of { role, content }', {
      status: 400,
    })
  }

  const last = rawMessages[rawMessages.length - 1]
  // The client controls the whole history, including who "said" the final message. If the
  // last turn were an assistant turn, an attacker could put words in the model's mouth and
  // have it continue from there ("prefill"). Only a user turn may come last.
  if (last.role !== 'user') {
    return new Response('The last message must be from the user', { status: 400 })
  }
  if (last.content.trim().length === 0) {
    return new Response('Last message must have non-empty content', { status: 400 })
  }
  if (last.content.length > MAX_MESSAGE_LENGTH) {
    return new Response(`Message too long (max ${MAX_MESSAGE_LENGTH} characters)`, {
      status: 400,
    })
  }

  // Last gate before anything costs money. Eval runs send many requests and prove who they are.
  if (!isEvalRequest(req.headers) && !allowMessage(clientKey(req.headers))) {
    return new Response('Too many messages. Try again in a few minutes.', { status: 429 })
  }

  const messages: ChatMessage[] = rawMessages
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_LENGTH) }))

  const intent = classifyIntent(last.content)
  if (intent.injectionSignal) {
    console.warn(
      '[security] injection-signal',
      JSON.stringify({ tags: intent.tags, preview: last.content.slice(0, 120) }),
    )
  }

  const canary = 'cnry_' + crypto.randomUUID().slice(0, 8)
  const guard = createLeakGuard(canary)
  const state = createRequestState()
  // Eval runs get an extra `meta` event describing what happened (see evalAccess.ts). Off unless
  // the request proves it knows EVAL_SECRET.
  const evalMode = isEvalRequest(req.headers)
  const source = traceSource(req.headers)
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (frame: string) => controller.enqueue(encoder.encode(frame))
      // Lets us stop the model early (client left, or a leak was caught).
      const stopModel = new AbortController()
      req.signal.addEventListener('abort', () => stopModel.abort(), { once: true })

      let outcome: 'ok' | 'error' | 'leak-blocked' = 'ok'
      let modelRequests: number | undefined
      let usage: { inputTokens?: number; outputTokens?: number } | undefined
      let degradedSent = false

      try {
        const result = streamText({
          model: getModel(),
          instructions: buildSystemPrompt({ canary }),
          messages,
          tools: {
            searchProfile: createSearchProfileTool(state),
            listServices: createListServicesTool(state),
          },
          stopWhen: isStepCount(MAX_STEPS),
          // isStepCount alone counts the answer as a step too. On the final step we take the
          // tools away, so the model must write a reply from what it already gathered.
          prepareStep: ({ stepNumber }) =>
            stepNumber >= MAX_STEPS - 1 ? { toolChoice: 'none' } : undefined,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          abortSignal: stopModel.signal,
          // Provider failures (quota, 503, network) arrive as stream events, not exceptions.
          onError: ({ error }) => {
            console.error('[chat] model stream error:', error instanceof Error ? error.message.slice(0, 200) : error)
          },
        })

        let emittedText = false
        let leaked = false
        let streamError: unknown

        // fullStream (not textStream): provider errors arrive as events, not exceptions.
        // Don't throw out of the loop when one arrives: leaving a for-await early cancels
        // the stream mid-flush. Record it, let the stream finish on its own, then report.
        for await (const part of result.fullStream) {
          if (leaked) continue // we told the model to stop; ignore whatever it still emits

          if (part.type === 'text-delta') {
            const { emit, leaked: hit } = guard.push(part.text)
            if (hit) {
              leaked = true
              outcome = 'leak-blocked'
              console.warn('[security] prompt-leak-blocked', JSON.stringify({ tags: intent.tags }))
              send(`data: ${JSON.stringify({ replace: LEAK_RESPONSE })}\n\n`)
              stopModel.abort()
              continue
            }
            if (emit) {
              emittedText = true
              send(`data: ${JSON.stringify({ delta: emit })}\n\n`)
            }
          } else if (part.type === 'tool-call') {
            console.log('[chat] tool-call', part.toolName, JSON.stringify(part.input))
          } else if (part.type === 'tool-result') {
            // Tell the client if retrieval fell back, so an outage is visible instead of silent.
            if (state.degradedReason && !degradedSent) {
              degradedSent = true
              send(
                `event: rag-status\ndata: ${JSON.stringify({ status: 'degraded', reason: state.degradedReason })}\n\n`,
              )
            }
          } else if (part.type === 'error') {
            streamError = part.error
          }
        }

        if (leaked) {
          send('data: [DONE]\n\n')
          return
        }
        if (streamError) {
          throw streamError instanceof Error ? streamError : new Error(String(streamError))
        }

        const tail = guard.flush()
        if (tail) {
          emittedText = true
          send(`data: ${JSON.stringify({ delta: tail })}\n\n`)
        }
        if (!emittedText) throw new Error('The model returned no text')

        // Best-effort telemetry: never let a logging problem fail a good answer.
        try {
          const totals = await result.totalUsage
          usage = { inputTokens: totals.inputTokens, outputTokens: totals.outputTokens }
          modelRequests = (await result.steps).length
        } catch {
          /* usage is optional */
        }

        if (evalMode) {
          send(
            `event: meta\ndata: ${JSON.stringify({
              model: MODEL_ID,
              intent: intent.tags,
              toolCalls: state.toolCalls,
              toolNames: state.toolNames,
              searches: state.searches.map((s) => ({ query: s.query, outcome: s.outcome, chunkIds: s.chunkIds })),
              degraded: state.degradedReason,
              modelRequests,
              tokens: usage,
            })}\n\n`,
          )
        }
        send('data: [DONE]\n\n')
      } catch (err) {
        outcome = 'error'
        // Full detail stays in server logs. Provider error text carries quota ids, model
        // names and doc links — visitors get a generic message (information disclosure).
        console.error('[chat] request failed:', err instanceof Error ? err.message.slice(0, 300) : err)
        send(`event: error\ndata: ${JSON.stringify({ message: 'The assistant is unavailable right now.' })}\n\n`)
      } finally {
        // One structured line per request: the poor man's trace. Contains no visitor text.
        console.log(
          JSON.stringify({
            evt: 'chat',
            source, // e.g. 'eval' — keeps synthetic traffic separable from real visitors
            outcome,
            ms: Date.now() - startedAt,
            model: MODEL_ID,
            intent: intent.tags,
            messages: messages.length,
            toolCalls: state.toolCalls,
            degraded: state.degradedReason,
            searches: state.searches,
            modelRequests,
            tokens: usage,
          }),
        )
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
