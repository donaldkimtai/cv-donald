// Pure service logic, shared by the React app and the chat API. No browser or Vite APIs here.
import { fallbackServices } from '../data/profile'
import type { Service } from './types'

export const SERVICES_QUERY = /* groq */ `*[_type == "service" && defined(slug.current)] | order(coalesce(order, 999) asc, title asc){
  title, "slug": slug.current, summary, icon, description,
  included, excluded, deliverables, turnaround, price, order
}`

// Sanity returns null for unset fields, and an editor can leave blank strings behind.
const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined

const list = (value: unknown): string[] | undefined => {
  const items = Array.isArray(value) ? value.map(text).filter((v) => v !== undefined) : []
  return items.length > 0 ? items : undefined
}

/** Cleans published entries. Falls back to the built-in services only when none are usable. */
export function resolveServices(published: Service[] | null): Service[] {
  const usable = (published ?? [])
    .filter((s) => text(s?.slug) && text(s?.title))
    .map((s) => ({
      slug: s.slug.trim(),
      title: s.title.trim(),
      summary: text(s.summary) ?? '',
      icon: text(s.icon),
      description: text(s.description),
      included: list(s.included),
      excluded: list(s.excluded),
      deliverables: list(s.deliverables),
      turnaround: text(s.turnaround),
      price: text(s.price),
      order: s.order,
    }))
  return usable.length > 0 ? usable : fallbackServices
}

export type ServiceLookup =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'found'; service: Service }

/** `null` means "not fetched yet", which must never be shown as "not found". */
export function lookupService(services: Service[] | null, slug: string): ServiceLookup {
  if (!services) return { status: 'loading' }
  const service = services.find((s) => s.slug === slug)
  return service ? { status: 'found', service } : { status: 'missing' }
}

/** The slug comes from the URL, so only a known service's own title is ever returned. */
export function contactSubject(services: Service[], slug: string | null): string {
  return services.find((s) => s.slug === slug)?.title ?? ''
}
