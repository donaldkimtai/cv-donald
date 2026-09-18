import { buildChunks } from './chunkProfile'
import { embedText } from '../../api/_lib/embeddings'
import { upsertChunks, deleteChunksNotIn } from '../../api/_lib/vectorStore'

async function main() {
  const chunks = buildChunks()
  console.log(`Chunked profile.ts into ${chunks.length} pieces. Embedding...`)

  const rows = []
  for (const chunk of chunks) {
    const embedding = await embedText(chunk.content, 'RETRIEVAL_DOCUMENT')
    rows.push({ ...chunk, embedding })
    console.log(`  embedded ${chunk.id}`)
  }

  console.log(`Upserting ${rows.length} rows to Supabase...`)
  await upsertChunks(rows)

  const currentIds = chunks.map((c) => c.id)
  const deletedIds = await deleteChunksNotIn(currentIds)

  console.log(
    `Done. ${rows.length} upserted, ${deletedIds.length} deleted (no longer in profile.ts).`,
  )
  if (deletedIds.length > 0) {
    console.log(`  deleted: ${deletedIds.join(', ')}`)
  }
}

main().catch((err) => {
  console.error('Ingestion failed:', err)
  process.exit(1)
})
