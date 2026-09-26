import { createGoogleGenerativeAI } from '@ai-sdk/google'

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export const MODEL_ID = process.env.GEMINI_MODEL ?? 'gemini-3.6-flash'

/**
 * The single provider swap point. Everything else in api/ talks to the AI SDK's
 * provider-agnostic API, so moving to Claude later means changing this function
 * (e.g. `createAnthropic({ apiKey })('claude-...')`) and nothing else.
 *
 * The key is read lazily, per call, and explicitly: the SDK's default env var is
 * GOOGLE_GENERATIVE_AI_API_KEY, but this project already standardised on GEMINI_API_KEY.
 */
export function getModel() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set on the server')
  }
  return createGoogleGenerativeAI({ apiKey })(MODEL_ID)
}
