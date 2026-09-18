import { embedText } from './embeddings'
import { queryTopChunks, type RetrievedChunk } from './vectorStore'

const TOP_K = 5
// Cosine similarity always returns the k nearest neighbors, even for a fully
// off-topic question ("what's 2+2") — without a floor, you'd still get 5
// weakly-related CV chunks back. This lets retrieval legitimately return
// nothing instead of handing the model marginally-related context.
const MIN_SIMILARITY = 0.5

export async function retrieveContext(userMessage: string): Promise<RetrievedChunk[]> {
  const queryEmbedding = await embedText(userMessage, 'RETRIEVAL_QUERY')
  const chunks = await queryTopChunks(queryEmbedding, TOP_K)
  return chunks.filter((chunk) => chunk.similarity > MIN_SIMILARITY)
}
