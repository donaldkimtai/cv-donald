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

export interface RetrieveOptions {
  /** Override RERANK_ENABLED (used by scripts/eval to compare both modes). */
  rerank?: boolean
}

export async function retrieveContext(
  userMessage: string,
  options: RetrieveOptions = {},
): Promise<RetrievedChunk[]> {
  const useRerank = options.rerank ?? process.env.RERANK_ENABLED === 'true'

  const queryEmbedding = await embedText(userMessage, 'RETRIEVAL_QUERY')
  const candidates = await queryTopChunks(queryEmbedding, useRerank ? RERANK_POOL : TOP_K)
  const relevant = candidates.filter((chunk) => chunk.similarity > MIN_SIMILARITY)

  return useRerank ? rerankChunks(userMessage, relevant, TOP_K) : relevant
}
