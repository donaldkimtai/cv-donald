import { Link } from 'react-router-dom'
import ServiceCard from './ServiceCard'
import type { Service } from '../lib/types'

/** `undefined` while loading, `null` when loading failed. */
export default function ServiceGrid({
  services,
  className,
}: {
  services: Service[] | null | undefined
  className: string
}) {
  if (services === undefined) return <p className="mt-8 min-h-40 text-fg-muted">Loading…</p>
  if (services === null) {
    return (
      <p className="mt-8 min-h-40 text-fg-muted">
        Services couldn&rsquo;t be loaded. Refresh the page, or{' '}
        <Link to="/contact" className="font-semibold text-accent underline">
          ask me directly
        </Link>
        .
      </p>
    )
  }
  return (
    <div className={`mt-8 grid gap-4 sm:grid-cols-2 ${className}`}>
      {services.map((s) => (
        <ServiceCard key={s.slug} service={s} />
      ))}
    </div>
  )
}
