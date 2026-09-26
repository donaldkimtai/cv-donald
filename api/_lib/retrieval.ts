import { embedText } from './embeddings'
import { queryTopChunks, type RetrievedChunk } from './vectorStore'
import { rerankChunks } from './rerank'

const TOP_K = 5
// When reranking, fetch a wider pool so there's something to reorder, then cut back to TOP_K.
const RERANK_POOL = 10
// Cosine similarity always returns the k nearest neighbors, even for a fully
// off-topic question ("what's 2+2") — without a floor, you'd still get 5
// weakly-related CV chunks back. This lets retrieval legitimately return nothing.
const MIN_SIMILARITY = 0.5

/** Which stage of retrieval failed. A closed vocabulary so logs and the client can act on it. */
export type DegradedReason = 'embedding_fail' | 'retrieval_fail' | 'retrieval_timeout'

export class RetrievalError extends Error {
  readonly reason: DegradedReason

  // Written the long way on purpose: tsconfig sets erasableSyntaxOnly, which forbids
  // constructor parameter properties (`constructor(readonly reason: ...)`).
  constructor(reason: DegradedReason, cause: unknown) {
    super(`${reason}: ${cause instanceof Error ? cause.message : String(cause)}`)
    this.name = 'RetrievalError'
    this.reason = reason
  }
}

export interface RetrievalMetrics {
  embeddingMs: number
  searchMs: number
  rerankMs: number
}

export interface RetrievalResult {
  chunks: RetrievedChunk[]
  metrics: RetrievalMetrics
}

export interface RetrieveOptions {
  /** Override RERANK_ENABLED (used by scripts/eval to compare both modes). */
  rerank?: boolean
}

export async function retrieveContext(
  userMessage: string,
  options: RetrieveOptions = {},
): Promise<RetrievalResult> {
  const useRerank = options.rerank ?? process.env.RERANK_ENABLED === 'true'
  const metrics: RetrievalMetrics = { embeddingMs: 0, searchMs: 0, rerankMs: 0 }

  let queryEmbedding: number[]
  const embedStart = Date.now()
  try {
    queryEmbedding = await embedText(userMessage, 'RETRIEVAL_QUERY')
  } catch (err) {
    throw new RetrievalError('embedding_fail', err)
  }
  metrics.embeddingMs = Date.now() - embedStart

  let candidates: RetrievedChunk[]
  const searchStart = Date.now()
  try {
    candidates = await queryTopChunks(queryEmbedding, useRerank ? RERANK_POOL : TOP_K)
  } catch (err) {
    throw new RetrievalError('retrieval_fail', err)
  }
  metrics.searchMs = Date.now() - searchStart

  const relevant = candidates.filter((chunk) => chunk.similarity > MIN_SIMILARITY)
  if (!useRerank) return { chunks: relevant, metrics }

  const rerankStart = Date.now()
  const chunks = await rerankChunks(userMessage, relevant, TOP_K)
  metrics.rerankMs = Date.now() - rerankStart
  return { chunks, metrics }
}
