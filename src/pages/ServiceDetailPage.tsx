import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import NotFoundPage from './NotFoundPage'
import { getServices } from '../lib/queries'
import { lookupService } from '../lib/services'
import type { Service } from '../lib/types'

function ListSection({ title, items }: { title: string; items?: string[] }) {
  if (!items) return null
  return (
    <section>
      <h2 className="font-display text-xl font-semibold text-fg">{title}</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-fg-muted">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </section>
  )
}

function Fact({ title, value }: { title: string; value?: string }) {
  if (!value) return null
  return (
    <section>
      <h2 className="font-display text-xl font-semibold text-fg">{title}</h2>
      <p className="mt-2 text-fg-muted">{value}</p>
    </section>
  )
}

export default function ServiceDetailPage() {
  const { slug = '' } = useParams()
  const [services, setServices] = useState<Service[] | null>()

  useEffect(() => {
    let cancelled = false
    getServices().then((s) => {
      if (!cancelled) setServices(s)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const result = lookupService(services, slug)
  const title = result.status === 'found' ? result.service.title : null

  useEffect(() => {
    if (!title) return
    const previous = document.title
    document.title = `${title} · Donald Kimtai`
    return () => {
      document.title = previous
    }
  }, [title])

  if (result.status === 'loading') {
    return <div className="container-page py-32 text-center text-fg-muted">Loading…</div>
  }
  if (result.status === 'unavailable') {
    return (
      <div className="container-page py-32 text-center text-fg-muted">
        This service couldn&rsquo;t be loaded. Refresh the page, or{' '}
        <Link to="/contact" className="font-semibold text-accent underline">
          ask me directly
        </Link>
        .
      </div>
    )
  }
  if (result.status === 'missing') return <NotFoundPage />

  const { service } = result
  return (
    <article className="container-page py-10 sm:py-14">
      <Link to="/services" className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
        <ArrowLeft size={14} aria-hidden /> All services
      </Link>
      <div className="mt-6 flex max-w-2xl flex-col gap-8">
        <header>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
            {service.title}
          </h1>
          <p className="mt-3 text-lg text-fg-muted">{service.summary}</p>
        </header>
        {service.description && (
          <p className="whitespace-pre-line text-fg">{service.description}</p>
        )}
        <ListSection title="What's included" items={service.included} />
        <ListSection title="Not included" items={service.excluded} />
        <ListSection title="Deliverables" items={service.deliverables} />
        <Fact title="Turnaround" value={service.turnaround} />
        <Fact title="Price" value={service.price} />
        <Link
          to={`/contact?service=${encodeURIComponent(service.slug)}`}
          className="inline-flex w-fit items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover"
        >
          Request this service <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
    </article>
  )
}
