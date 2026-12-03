import { SERVICES_QUERY, resolveServices } from '../../src/lib/services'
import type { Service } from '../../src/lib/types'

const TIMEOUT_MS = 2000

/**
 * The published services, read from Sanity's public CDN (published documents only, no token).
 * `null` means "we could not find out". That is deliberately different from "none published":
 * on an outage the assistant must not present the built-in defaults as current offers.
 */
export async function loadServices(fetcher: typeof fetch = fetch): Promise<Service[] | null> {
  const projectId = process.env.VITE_SANITY_PROJECT_ID
  if (!projectId) return resolveServices(null)
  const dataset = process.env.VITE_SANITY_DATASET || 'production'
  const version = process.env.VITE_SANITY_API_VERSION || '2024-10-01'
  const url =
    `https://${projectId}.apicdn.sanity.io/v${version}/data/query/${dataset}` +
    `?perspective=published&query=${encodeURIComponent(SERVICES_QUERY)}`

  try {
    const res = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) throw new Error(`Sanity answered ${res.status}`)
    const { result } = (await res.json()) as { result?: Service[] }
    if (!Array.isArray(result)) throw new Error('Sanity returned no result list')
    return resolveServices(result)
  } catch (err) {
    console.error('[services] load failed:', err instanceof Error ? err.message.slice(0, 200) : err)
    return null
  }
}

/** What the model reads as tool output. A field that is not set is simply absent. */
export function formatServices(services: Service[] | null): string {
  if (!services) {
    return 'The service list is unavailable right now. Do not name specific offers, prices or turnaround. Point the visitor to the services page (/services) and the contact form (/contact).'
  }
  return services
    .map((s) =>
      [
        `## ${s.title} (page: /services/${s.slug})`,
        s.summary,
        s.description,
        s.included && `Included: ${s.included.join('; ')}`,
        s.excluded && `Not included: ${s.excluded.join('; ')}`,
        s.deliverables && `Deliverables: ${s.deliverables.join('; ')}`,
        s.turnaround && `Turnaround: ${s.turnaround}`,
        s.price && `Price: ${s.price}`,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n\n')
}
