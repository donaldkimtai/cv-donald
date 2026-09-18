export type EmbeddingTaskType = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY'

const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? 'gemini-embedding-001'

// Must match the `vector(N)` column width in Supabase (see scripts/ingest and
// the Supabase SQL setup) — 768 is Google's recommended size: far less storage
// than the 3072-dim default for ~0.26% quality loss, which is nothing at our scale.
const OUTPUT_DIMENSIONALITY = 768

/**
 * Embeds one piece of text into a vector for similarity search.
 *
 * `taskType` matters and is easy to get wrong silently: Gemini's embedding
 * model is trained asymmetrically for retrieval. Use RETRIEVAL_DOCUMENT when
 * embedding content going INTO the vector store (ingestion), and
 * RETRIEVAL_QUERY when embedding a user's question at chat time. Using the
 * wrong one doesn't error — it just quietly makes retrieval less accurate.
 */
export async function embedText(text: string, taskType: EmbeddingTaskType): Promise<number[]> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set on the server')
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:embedContent?key=${apiKey}`

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality: OUTPUT_DIMENSIONALITY,
    }),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(`Gemini embedding request failed (${response.status}): ${errorText.slice(0, 300)}`)
  }

  const data = (await response.json()) as { embedding?: { values?: unknown } }
  const values = data?.embedding?.values

  if (!Array.isArray(values) || values.length !== OUTPUT_DIMENSIONALITY) {
    throw new Error(
      `Unexpected embedding response shape (expected ${OUTPUT_DIMENSIONALITY} values)`,
    )
  }

  return values as number[]
}
