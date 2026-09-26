import { tool } from 'ai'
import { z } from 'zod'
import { retrieveContext } from './retrieval'
import { formatChunks, buildFullProfileContext } from './systemPrompt'

const RETRIEVAL_TIMEOUT_MS = 3000
// The model can issue several tool calls inside ONE step (in parallel), so
// isStepCount() alone doesn't bound cost. Each execution = 1 Gemini embed call +
// 1 Supabase query (+ a rerank call when enabled) — this is the real ceiling.
const MAX_TOOL_CALLS_PER_REQUEST = 4

/**
 * The model-facing retrieval tool. Security shape: the model controls ONE thing —
 * a short natural-language `query`. It never sees or sets k, table names, filters,
 * or SQL; those are fixed server-side in retrieval.ts / vectorStore.ts. This tool
 * runs with the service_role key, so what the model is allowed to ask for IS the
 * access-control boundary — keep this schema as narrow as possible.
 *
 * Built per request (a factory, not a module constant) so the call budget below is
 * scoped to one visitor message and can't leak between requests.
 */
export function createSearchProfileTool() {
  let calls = 0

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
      calls += 1
      if (calls > MAX_TOOL_CALLS_PER_REQUEST) {
        console.warn(`[searchProfile] call budget exceeded (${calls}), refusing: ${query}`)
        return 'Search limit reached for this question. Answer using only what you have already found.'
      }

      try {
        const chunks = await Promise.race([
          retrieveContext(query),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Retrieval timed out')), RETRIEVAL_TIMEOUT_MS),
          ),
        ])
        return formatChunks(chunks)
      } catch (err) {
        console.error('[searchProfile] retrieval failed, returning full profile instead:', err)
        return buildFullProfileContext()
      }
    },
  })
}
