import { tool } from 'ai'
import { z } from 'zod'
import {
  retrieveContext,
  RetrievalError,
  type DegradedReason,
  type RetrievalMetrics,
} from './retrieval'
import { formatServices, loadServices } from './services'
import { formatChunks, buildFullProfileContext } from './systemPrompt'

const RETRIEVAL_TIMEOUT_MS = 3000
// The model can issue several tool calls inside ONE step (in parallel), so
// isStepCount() alone doesn't bound cost. Each execution = 1 Gemini embed call +
// 1 Supabase query (+ a rerank call when enabled) — this is the real ceiling.
const MAX_TOOL_CALLS_PER_REQUEST = 4

export interface SearchRecord {
  query: string
  outcome: 'ok' | 'no_match' | 'budget_exceeded' | DegradedReason
  chunkIds: string[]
  topSimilarity: number | null
  ms: number
  metrics?: RetrievalMetrics
}

/** Everything that happened inside the tool during one request. chat.ts reads it for status events and logs. */
export interface RequestState {
  toolCalls: number
  /** Which tool each call was, in order. */
  toolNames: string[]
  degradedReason: DegradedReason | null
  searches: SearchRecord[]
}

export function createRequestState(): RequestState {
  return { toolCalls: 0, toolNames: [], degradedReason: null, searches: [] }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new RetrievalError('retrieval_timeout', `exceeded ${ms}ms`)), ms)
  })
  // Clear the timer once either side wins, so a fast search doesn't leave one pending.
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

/**
 * The model-facing retrieval tool. Security shape: the model controls ONE thing —
 * a short natural-language `query`. It never sees or sets k, table names, filters,
 * or SQL; those are fixed server-side in retrieval.ts / vectorStore.ts. This tool
 * runs with the service_role key, so what the model is allowed to ask for IS the
 * access-control boundary — keep this schema as narrow as possible.
 *
 * Built per request (a factory, not a module constant) so the call budget and the
 * recorded state are scoped to one visitor message and can't leak between requests.
 */
export function createSearchProfileTool(state: RequestState) {
  return tool({
    description:
      "Search Donald's profile for facts about his background, skills, experience, education, " +
      'certifications, projects, and contact details. Use it before answering any factual question about him.',
    inputSchema: z.object({
      query: z
        .string()
        .min(1)
        .max(200)
        .describe('A short, specific search query, e.g. "cloud platforms" or "BodaGo project"'),
    }),
    execute: async ({ query }) => {
      state.toolCalls += 1
      state.toolNames.push('searchProfile')
      const started = Date.now()

      if (state.toolCalls > MAX_TOOL_CALLS_PER_REQUEST) {
        console.warn(`[searchProfile] call budget exceeded (${state.toolCalls}), refusing`)
        state.searches.push({
          query,
          outcome: 'budget_exceeded',
          chunkIds: [],
          topSimilarity: null,
          ms: 0,
        })
        return 'Search limit reached for this question. Answer using only what you have already found.'
      }

      try {
        const { chunks, metrics } = await withTimeout(retrieveContext(query), RETRIEVAL_TIMEOUT_MS)
        state.searches.push({
          query,
          outcome: chunks.length > 0 ? 'ok' : 'no_match',
          chunkIds: chunks.map((c) => c.id),
          topSimilarity: chunks[0]?.similarity ?? null,
          ms: Date.now() - started,
          metrics,
        })
        return formatChunks(chunks)
      } catch (err) {
        const reason: DegradedReason = err instanceof RetrievalError ? err.reason : 'retrieval_fail'
        state.degradedReason ??= reason
        state.searches.push({
          query,
          outcome: reason,
          chunkIds: [],
          topSimilarity: null,
          ms: Date.now() - started,
        })
        console.error(
          `[searchProfile] ${reason}, returning full profile instead:`,
          err instanceof Error ? err.message.slice(0, 200) : err,
        )
        return buildFullProfileContext()
      }
    },
  })
}

/**
 * Takes no input at all, so there is nothing for a visitor to steer. The output is editor-written
 * text from Sanity entering the model's context: an indirect prompt injection path if the Sanity
 * account is ever compromised. The prompt treats it as data, and the leak guard still applies.
 */
export function createListServicesTool(state: RequestState) {
  return tool({
    description:
      "List the services Donald currently offers, with whatever each one states about what is included, " +
      'turnaround and price. Use it for any question about services, pricing, timelines or hiring him.',
    inputSchema: z.object({}),
    execute: async () => {
      state.toolCalls += 1
      state.toolNames.push('listServices')
      if (state.toolCalls > MAX_TOOL_CALLS_PER_REQUEST) {
        return 'Tool limit reached for this question. Answer using only what you have already found.'
      }
      return formatServices(await loadServices())
    },
  })
}
