// SECURITY: this file uses the Supabase service_role key, which bypasses Row
// Level Security entirely. Only ever import it from api/_lib or scripts —
// never from src/, or the key would end up in the browser bundle.

export interface RetrievedChunk {
  id: string
  section: string
  title: string
  content: string
  similarity: number
}

/**
 * Queries Supabase's match_profile_chunks RPC for the top-K most similar
 * chunks to the given embedding. Raw fetch against Supabase's PostgREST API
 * (no @supabase/supabase-js) — same reasoning as llm.ts's hand-rolled Gemini
 * calls: one RPC call doesn't need a client library, and the SDK's
 * sub-dependencies have a documented history of not reliably tree-shaking
 * out of Edge bundles.
 */
export async function queryTopChunks(embedding: number[], k: number): Promise<RetrievedChunk[]> {
  const url = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set on the server')
  }

  const response = await fetch(`${url}/rest/v1/rpc/match_profile_chunks`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query_embedding: embedding, match_count: k }),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(`Supabase RPC failed (${response.status}): ${errorText.slice(0, 300)}`)
  }

  return (await response.json()) as RetrievedChunk[]
}

interface UpsertRow {
  id: string
  section: string
  title: string
  content: string
  embedding: number[]
}

/** Used only by the ingestion script (scripts/ingest/run.ts), never the request path. */
export async function upsertChunks(rows: UpsertRow[]): Promise<void> {
  const url = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set')
  }

  const response = await fetch(`${url}/rest/v1/profile_chunks?on_conflict=id`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(`Supabase upsert failed (${response.status}): ${errorText.slice(0, 300)}`)
  }
}

/** Used only by the ingestion script, to reconcile deleted profile.ts entries. */
export async function deleteChunksNotIn(ids: string[]): Promise<string[]> {
  const url = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set')
  }

  const idList = ids.map((id) => `"${id}"`).join(',')
  const response = await fetch(
    `${url}/rest/v1/profile_chunks?id=not.in.(${idList})&select=id`,
    {
      method: 'DELETE',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Prefer: 'return=representation',
      },
    },
  )

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(`Supabase delete failed (${response.status}): ${errorText.slice(0, 300)}`)
  }

  const deleted = (await response.json()) as { id: string }[]
  return deleted.map((row) => row.id)
}
